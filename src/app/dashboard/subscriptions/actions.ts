
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type SubscriptionActionResult = {
  success: boolean;
  message: string;
};

type PaymentModel = "free_trial" | "school_paid" | "student_paid";

type SubscriptionAction =
  | "approve"
  | "activate"
  | "suspend"
  | "cancel";

async function verifySuperAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const { data: isSuperAdmin, error: roleError } =
    await supabase.rpc("is_super_admin");

  if (roleError || !isSuperAdmin) {
    throw new Error("You are not authorized to manage subscriptions.");
  }

  const admin = createAdminClient();

  const { data: profile, error: profileError } = await admin
    .from("user_profiles")
    .select("id")
    .eq("auth_user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (profileError || !profile) {
    throw new Error("Your active administrator profile could not be verified.");
  }

  return {
    supabase,
    admin,
    profileId: profile.id as string,
  };
}

function validDate(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !value.trim()) return null;

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) return null;

  return value;
}

function validAmount(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !value.trim()) return null;

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) return null;

  return Math.round(amount * 100) / 100;
}

function refreshSubscriptionPages() {
  revalidatePath("/dashboard/subscriptions");
  revalidatePath("/dashboard/billing");
  revalidatePath("/dashboard");
}

export async function updateSubscriptionPlan(
  planId: string,
  description: string,
  isActive: boolean
): Promise<SubscriptionActionResult> {
  try {
    const { admin } = await verifySuperAdmin();

    if (!planId) {
      return { success: false, message: "Select a valid plan." };
    }

    if (typeof description !== "string" || description.length > 1000) {
      return {
        success: false,
        message: "The plan description is too long.",
      };
    }

    if (typeof isActive !== "boolean") {
      return { success: false, message: "Invalid plan status." };
    }

    const { error } = await admin
      .from("subscription_plans")
      .update({
        description: description.trim() || null,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", planId);

    if (error) {
      console.error("Plan update error:", error);

      return {
        success: false,
        message: "The subscription plan could not be updated.",
      };
    }

    refreshSubscriptionPages();

    return {
      success: true,
      message: "Subscription plan updated successfully.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}

export async function createSchoolSubscription(
  formData: FormData
): Promise<SubscriptionActionResult> {
  try {
    const { admin } = await verifySuperAdmin();

    const schoolId = String(formData.get("school_id") ?? "").trim();
    const sessionId = String(formData.get("session_id") ?? "").trim();
    const planId = String(formData.get("plan_id") ?? "").trim();
    const paymentModel = String(
      formData.get("payment_model") ?? ""
    ) as PaymentModel;

    if (!schoolId || !sessionId || !planId) {
      return {
        success: false,
        message: "Select a school, academic session and subscription plan.",
      };
    }

    if (
      !["free_trial", "school_paid", "student_paid"].includes(paymentModel)
    ) {
      return {
        success: false,
        message: "Select a valid subscription model.",
      };
    }

    const { data: school, error: schoolError } = await admin
      .from("schools")
      .select("id")
      .eq("id", schoolId)
      .eq("status", "active")
      .maybeSingle();

    if (schoolError || !school) {
      return {
        success: false,
        message: "The selected school is not available or active.",
      };
    }

    const { data: session, error: sessionError } = await admin
      .from("academic_sessions")
      .select("id, school_id")
      .eq("id", sessionId)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (sessionError || !session) {
      return {
        success: false,
        message: "The selected academic session does not belong to this school.",
      };
    }

    const { data: plan, error: planError } = await admin
      .from("subscription_plans")
      .select("id, plan_type, is_active")
      .eq("id", planId)
      .maybeSingle();

    if (
      planError ||
      !plan ||
      !plan.is_active ||
      plan.plan_type !== paymentModel
    ) {
      return {
        success: false,
        message: "The selected plan is inactive or does not match the model.",
      };
    }

    const { data: existing, error: existingError } = await admin
      .from("school_session_subscriptions")
      .select("id")
      .eq("school_id", schoolId)
      .eq("session_id", sessionId)
      .maybeSingle();

    if (existingError) {
      return {
        success: false,
        message: "Unable to verify existing subscriptions for this session.",
      };
    }

    if (existing) {
      return {
        success: false,
        message:
          "A subscription already exists for this school and academic session.",
      };
    }

    const trialStart = validDate(formData.get("trial_start_date"));
    const trialEnd = validDate(formData.get("trial_end_date"));

    const schoolAmount = validAmount(formData.get("agreed_school_amount"));
    const studentAmount = validAmount(formData.get("agreed_student_amount"));

    if (paymentModel === "free_trial") {
      if (!trialStart || !trialEnd || trialEnd < trialStart) {
        return {
          success: false,
          message: "Enter valid trial start and end dates.",
        };
      }
    }

    if (paymentModel === "school_paid" && !schoolAmount) {
      return {
        success: false,
        message: "Enter the agreed school subscription amount.",
      };
    }

    if (paymentModel === "student_paid" && !studentAmount) {
      return {
        success: false,
        message: "Enter the agreed student access amount.",
      };
    }

    const { error: insertError } = await admin
      .from("school_session_subscriptions")
      .insert({
        school_id: schoolId,
        session_id: sessionId,
        plan_id: planId,
        payment_model: paymentModel,
        status: "pending",
        agreed_school_amount:
          paymentModel === "school_paid" ? schoolAmount : null,
        agreed_student_amount:
          paymentModel === "student_paid" ? studentAmount : null,
        currency: "NGN",
        trial_start_date:
          paymentModel === "free_trial" ? trialStart : null,
        trial_end_date:
          paymentModel === "free_trial" ? trialEnd : null,
        payment_status:
          paymentModel === "school_paid" ? "pending" : "not_required",
        amount_paid: 0,
      });

    if (insertError) {
      console.error("Subscription creation error:", insertError);

      return {
        success: false,
        message:
          insertError.code === "23505"
            ? "A subscription already exists for this school and session."
            : "The subscription could not be created. Please check the supplied details.",
      };
    }

    refreshSubscriptionPages();

    return {
      success: true,
      message: "School subscription configuration created successfully.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}

export async function changeSchoolSubscriptionStatus(
  subscriptionId: string,
  action: SubscriptionAction
): Promise<SubscriptionActionResult> {
  try {
    const { admin, profileId } = await verifySuperAdmin();

    if (!subscriptionId) {
      return {
        success: false,
        message: "Select a valid subscription.",
      };
    }

    if (!["approve", "activate", "suspend", "cancel"].includes(action)) {
      return {
        success: false,
        message: "Invalid subscription action.",
      };
    }

    const { data: subscription, error: subscriptionError } = await admin
      .from("school_session_subscriptions")
      .select(
        "id, payment_model, status, payment_status, trial_start_date, trial_end_date, approved_at"
      )
      .eq("id", subscriptionId)
      .maybeSingle();

    if (subscriptionError || !subscription) {
      return {
        success: false,
        message: "The selected subscription could not be found.",
      };
    }

    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Africa/Lagos",
    });

    let newStatus = subscription.status;
    const update: Record<string, unknown> = {};

    if (action === "approve") {
      if (subscription.status !== "pending") {
        return {
          success: false,
          message: "Only pending subscriptions can be approved.",
        };
      }

      update.approved_by = profileId;
      update.approved_at = new Date().toISOString();

      if (subscription.payment_model === "student_paid") {
        newStatus = "active";
      } else if (
        subscription.payment_model === "free_trial" &&
        subscription.trial_start_date &&
        subscription.trial_end_date &&
        today >= subscription.trial_start_date &&
        today <= subscription.trial_end_date
      ) {
        newStatus = "active";
      } else if (
        subscription.payment_model === "school_paid" &&
        subscription.payment_status === "successful"
      ) {
        newStatus = "active";
      } else {
        newStatus = "approved";
      }

      update.status = newStatus;
    }

    if (action === "activate") {
      if (!["approved", "suspended"].includes(subscription.status)) {
        return {
          success: false,
          message: "Only approved or suspended subscriptions can be activated.",
        };
      }

      if (subscription.payment_model === "school_paid") {
        if (subscription.payment_status !== "successful") {
          return {
            success: false,
            message:
              "This school subscription cannot be activated until its payment has been verified.",
          };
        }
      }

      if (subscription.payment_model === "free_trial") {
        if (
          !subscription.trial_start_date ||
          !subscription.trial_end_date ||
          today < subscription.trial_start_date ||
          today > subscription.trial_end_date
        ) {
          return {
            success: false,
            message:
              "The free trial can only be activated within its approved trial dates.",
          };
        }
      }

      if (!subscription.approved_at) {
        return {
          success: false,
          message: "Approve this subscription before activating it.",
        };
      }

      newStatus = "active";
      update.status = newStatus;
    }

    if (action === "suspend") {
      if (!["approved", "active"].includes(subscription.status)) {
        return {
          success: false,
          message: "Only approved or active subscriptions can be suspended.",
        };
      }

      newStatus = "suspended";
      update.status = newStatus;
    }

    if (action === "cancel") {
      if (["cancelled", "expired"].includes(subscription.status)) {
        return {
          success: false,
          message: "This subscription is already closed.",
        };
      }

      newStatus = "cancelled";
      update.status = newStatus;
    }

    const { error: updateError } = await admin
      .from("school_session_subscriptions")
      .update(update)
      .eq("id", subscriptionId);

    if (updateError) {
      console.error("Subscription status update error:", updateError);

      return {
        success: false,
        message:
          "The subscription status could not be changed. Check the subscription requirements and try again.",
      };
    }

    refreshSubscriptionPages();

    return {
      success: true,
      message: `Subscription ${newStatus.replaceAll("_", " ")} successfully.`,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}

/**
 * Super Admin only:
 * Records a student's cash payment and grants session access.
 *
 * The RPC is deliberately called through the authenticated Supabase
 * client because the database function independently checks auth.uid()
 * and is_super_admin(). Never call this RPC using the service-role client.
 */
export async function activateStudentCashPayment(
  formData: FormData
): Promise<SubscriptionActionResult> {
  try {
    const { supabase } = await verifySuperAdmin();

    const schoolId = String(formData.get("school_id") ?? "").trim();
    const studentId = String(formData.get("student_id") ?? "").trim();
    const sessionId = String(formData.get("session_id") ?? "").trim();
    const amount = validAmount(formData.get("amount"));
    const receiptReference = String(
      formData.get("cash_receipt_reference") ?? ""
    ).trim();
    const reason = String(formData.get("reason") ?? "").trim();

    if (!schoolId || !studentId || !sessionId) {
      return {
        success: false,
        message: "The school, student and academic session are required.",
      };
    }

    if (!amount) {
      return {
        success: false,
        message: "Enter a valid cash payment amount.",
      };
    }

    if (receiptReference.length > 120) {
      return {
        success: false,
        message: "The receipt reference must not exceed 120 characters.",
      };
    }

    if (reason.length > 1000) {
      return {
        success: false,
        message: "The payment reason must not exceed 1,000 characters.",
      };
    }

    const { data: paymentId, error: activationError } = await supabase.rpc(
      "admin_activate_student_cash_payment",
      {
        p_school_id: schoolId,
        p_student_id: studentId,
        p_session_id: sessionId,
        p_amount: amount,
        p_receipt_reference: receiptReference || null,
        p_reason: reason || null,
      }
    );

    if (activationError || !paymentId) {
      console.error("Student cash activation error:", activationError);

      return {
        success: false,
        message:
          activationError?.message ||
          "The cash payment could not be activated. Verify the subscription, student and payment details.",
      };
    }

    refreshSubscriptionPages();

    return {
      success: true,
      message:
        "Cash payment recorded successfully. Student session access has been activated.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}
