/**
 * Import a read-only Django export into MySQL.
 * Does not connect until react-node/.env has a real DB_PASSWORD.
 * Does not modify PostgreSQL.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { prisma } from "../server/src/db.js";
import { assertRuntimeSecrets, databaseUrl } from "../server/src/config/env.js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
assertRuntimeSecrets();
process.env.DATABASE_URL = databaseUrl();

const ROLE_MAP: Record<string, "SUPER_ADMIN" | "STUDIO_MANAGER" | "SALES_EXECUTIVE" | "ACCOUNT_MANAGER" | "PRODUCER" | "QUALITY_ANALYST" | "CLIENT"> = {
  super_admin: "SUPER_ADMIN",
  studio_manager: "STUDIO_MANAGER",
  sales_executive: "SALES_EXECUTIVE",
  account_manager: "ACCOUNT_MANAGER",
  producer: "PRODUCER",
  quality_analyst: "QUALITY_ANALYST",
  client: "CLIENT",
};

const STATUS_MAP: Record<string, "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING"> = {
  active: "ACTIVE",
  inactive: "INACTIVE",
  suspended: "SUSPENDED",
  pending: "PENDING",
};

function asDate(value: unknown) {
  return value ? new Date(String(value)) : null;
}

function text(value: unknown) {
  return value == null ? "" : String(value);
}

function num(value: unknown, fallback = 0) {
  return value == null || value === "" ? fallback : Number(value);
}

function jsonValue(value: unknown) {
  if (value == null || value === "") return [];
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return value;
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function main() {
  const source = path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "mysql-migration", "django-export.json");
  if (!fs.existsSync(source)) {
    throw new Error(`Export file not found: ${source}`);
  }
  const data = JSON.parse(fs.readFileSync(source, "utf8")) as Record<string, Array<Record<string, unknown>>>;
  const counts: Record<string, number> = {};
  const mark = (label: string, n: number) => {
    counts[label] = n;
  };

  for (const row of data["core.Organization"] || []) {
    await prisma.organization.upsert({
      where: { id: String(row.id) },
      update: { name: String(row.name), status: String(row.status || "active"), contactEmail: text(row.contact_email), contactPhone: text(row.contact_phone) },
      create: {
        id: String(row.id),
        name: String(row.name),
        status: String(row.status || "active"),
        contactEmail: text(row.contact_email),
        contactPhone: text(row.contact_phone),
      },
    });
  }
  mark("organizations", (data["core.Organization"] || []).length);

  for (const row of data["accounts.User"] || []) {
    await prisma.user.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        email: String(row.email).toLowerCase(),
        passwordHash: String(row.password || ""),
        firstName: text(row.first_name),
        lastName: text(row.last_name),
        phone: text(row.phone),
        profileImage: text(row.profile_image) || null,
        role: ROLE_MAP[String(row.role)] || "CLIENT",
        accountStatus: STATUS_MAP[String(row.account_status)] || "PENDING",
        emailVerified: Boolean(row.email_verified),
        isActive: Boolean(row.is_active),
        lastLoginAt: asDate(row.last_login),
      },
    });
  }
  mark("users", (data["accounts.User"] || []).length);

  for (const row of data["accounts.AdministratorProfile"] || []) {
    await prisma.administratorProfile.upsert({
      where: { userId: String(row.user_id) },
      update: {},
      create: {
        id: String(row.id),
        userId: String(row.user_id),
        organizationId: String(row.organization_id),
        department: text(row.department),
        administratorRole: text(row.administrator_role),
        notes: text(row.notes),
      },
    });
  }

  for (const row of data["accounts.EmployeeProfile"] || []) {
    await prisma.employeeProfile.upsert({
      where: { userId: String(row.user_id) },
      update: {},
      create: {
        id: String(row.id),
        userId: String(row.user_id),
        organizationId: String(row.organization_id),
        publicId: String(row.public_id),
        department: text(row.department),
        designation: text(row.designation),
        employmentType: text(row.employment_type),
        workLocation: text(row.work_location),
        skills: text(row.skills),
        availability: text(row.availability),
        employmentStatus: text(row.employment_status) || "active",
        joiningDate: asDate(row.joining_date),
      },
    });
  }
  for (const row of data["accounts.EmployeeProfile"] || []) {
    if (row.reporting_manager_id) {
      await prisma.employeeProfile.update({
        where: { id: String(row.id) },
        data: { reportingManagerId: String(row.reporting_manager_id) },
      });
    }
  }

  for (const row of data["accounts.ClientProfile"] || []) {
    await prisma.clientProfile.upsert({
      where: { userId: String(row.user_id) },
      update: {},
      create: {
        id: String(row.id),
        userId: String(row.user_id),
        organizationId: String(row.organization_id),
        publicId: String(row.public_id),
        companyName: String(row.company_name),
        industry: text(row.industry),
        website: text(row.website),
        companySize: text(row.company_size),
        designation: text(row.designation),
        city: text(row.city),
        state: text(row.state),
        country: text(row.country) || "India",
        postalCode: text(row.postal_code),
        address: text(row.address),
        billingAddress: text(row.billing_address),
        gstNumber: text(row.gst_number),
        notes: text(row.notes),
        whatsapp: text(row.whatsapp),
        clientType: text(row.client_type) || "business",
        accountStatus: text(row.account_status) || "active",
        assignedAccountManagerId: row.assigned_account_manager_id ? String(row.assigned_account_manager_id) : null,
        joiningDate: asDate(row.joining_date),
      },
    });
  }

  for (const row of data["core.Service"] || []) {
    await prisma.service.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        slug: String(row.slug),
        name: String(row.name),
        description: text(row.description),
        status: text(row.status) || "active",
        publicationStatus: text(row.publication_status) || "published",
        homepageVisible: Boolean(row.homepage_visible),
        imagePath: text(row.image),
        sortOrder: num(row.sort_order),
      },
    });
  }

  for (const row of data["core.Package"] || []) {
    await prisma.package.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        serviceId: String(row.service_id),
        slug: String(row.slug),
        name: String(row.name),
        description: text(row.description),
        shortDescription: text(row.short_description),
        basePrice: num(row.base_price),
        promotionalPrice: row.promotional_price == null ? null : num(row.promotional_price),
        compareAtPrice: row.compare_at_price == null ? null : num(row.compare_at_price),
        gstRate: num(row.gst_rate, 18),
        status: text(row.status) || "active",
        publicationStatus: text(row.publication_status) || "draft",
        billingType: text(row.billing_type) || "one_time",
        billingInterval: text(row.billing_interval),
        subscriptionMonths: num(row.subscription_months),
        homepageVisible: Boolean(row.homepage_visible),
        featured: Boolean(row.featured),
        isBundle: Boolean(row.is_bundle),
        enquiryOnly: Boolean(row.enquiry_only),
        turnaroundDays: num(row.turnaround_days),
        revisionsIncluded: num(row.revisions_included),
        aiCreditBudget: num(row.ai_credit_budget),
        taskAllowance: num(row.task_allowance),
        orderAllowance: num(row.order_allowance),
        badge: text(row.badge),
        ctaText: text(row.cta_text) || "Choose package",
        terms: text(row.terms),
        pricingNote: text(row.pricing_note),
        imagePath: text(row.image),
        sortOrder: num(row.sort_order),
        archivedAt: asDate(row.archived_at),
      },
    });
  }

  for (const row of data["core.PackageDeliverable"] || []) {
    const existing = await prisma.packageDeliverable.findFirst({ where: { packageId: String(row.package_id), text: String(row.text), sortOrder: num(row.sort_order) } });
    if (!existing) {
      await prisma.packageDeliverable.create({ data: { packageId: String(row.package_id), text: String(row.text), sortOrder: num(row.sort_order) } });
    }
  }

  for (const row of data["core.BundleComponent"] || []) {
    await prisma.bundleComponent.upsert({
      where: { bundleId_componentId: { bundleId: String(row.bundle_id), componentId: String(row.component_id) } },
      update: { quantityLabel: text(row.quantity_label) },
      create: { bundleId: String(row.bundle_id), componentId: String(row.component_id), quantityLabel: text(row.quantity_label) },
    });
  }

  for (const row of data["core.SequenceCounter"] || []) {
    await prisma.sequenceCounter.upsert({
      where: { name: String(row.name) },
      update: { value: num(row.value) },
      create: { name: String(row.name), value: num(row.value) },
    });
  }

  for (const row of data["core.Lead"] || []) {
    await prisma.lead.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        name: String(row.name),
        email: text(row.email),
        phone: text(row.phone),
        company: text(row.company),
        source: text(row.source),
        status: text(row.status) || "new",
        notes: text(row.notes),
        assignedToId: row.assigned_to_id ? String(row.assigned_to_id) : null,
        createdById: row.created_by_id ? String(row.created_by_id) : null,
      },
    });
  }

  for (const row of data["core.Subscription"] || []) {
    await prisma.subscription.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        clientId: String(row.client_id),
        packageId: String(row.package_id),
        status: text(row.status) || "pending",
        startDate: asDate(row.start_date),
        periodStart: asDate(row.period_start),
        periodEnd: asDate(row.period_end),
        renewalDate: asDate(row.renewal_date),
        monthlyPieces: num(row.monthly_pieces),
        calendarStatus: text(row.calendar_status) || "draft",
        calendarNotes: text(row.calendar_notes),
        agreedPrice: num(row.agreed_price),
        gstAmount: num(row.gst_amount),
        billingInterval: text(row.billing_interval),
        packageSnapshotName: text(row.package_snapshot_name),
        deliverablesSnapshot: jsonValue(row.deliverables_snapshot) as object,
        taskAllowance: num(row.task_allowance),
        orderAllowance: num(row.order_allowance),
        paymentStatus: text(row.payment_status) || "pending",
        pricingNote: text(row.pricing_note),
        isDemo: Boolean(row.is_demo),
        accountManagerId: row.account_manager_id ? String(row.account_manager_id) : null,
      },
    });
  }

  for (const row of data["core.SubscriptionApplication"] || []) {
    await prisma.subscriptionApplication.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        leadId: row.lead_id ? String(row.lead_id) : null,
        fullName: String(row.full_name),
        businessName: text(row.business_name),
        email: String(row.email),
        whatsapp: text(row.whatsapp),
        industry: text(row.industry),
        website: text(row.website),
        serviceId: String(row.service_id),
        packageId: String(row.package_id),
        priceSnapshot: num(row.price_snapshot),
        gstSnapshot: num(row.gst_snapshot),
        requirements: text(row.requirements),
        consentAt: asDate(row.consent_at),
        assignedToId: row.assigned_to_id ? String(row.assigned_to_id) : null,
        adminNotes: text(row.admin_notes),
        status: text(row.status) || "new",
        clientId: row.client_id ? String(row.client_id) : null,
        subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
        confirmationEmailStatus: text(row.confirmation_email_status) || "pending",
        confirmationEmailError: text(row.confirmation_email_error),
        activatedAt: asDate(row.activated_at),
      },
    });
  }

  for (const row of data["orders.Order"] || []) {
    await prisma.order.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        title: text(row.title),
        organizationId: String(row.organization_id),
        clientId: String(row.client_id),
        serviceId: String(row.service_id),
        packageId: String(row.package_id),
        packageSnapshotName: text(row.package_snapshot_name),
        packageSnapshotPrice: num(row.package_snapshot_price),
        quantity: num(row.quantity, 1),
        workflowStage: text(row.workflow_stage) || "submitted",
        lifecycleStage: text(row.lifecycle_stage),
        requirements: text(row.requirements),
        referenceLinks: text(row.reference_links),
        priority: text(row.priority) || "medium",
        subtotal: num(row.subtotal),
        gstAmount: num(row.gst_amount),
        total: num(row.total),
        revisionsAllowed: num(row.revisions_allowed),
        revisionsUsed: num(row.revisions_used),
        turnaroundSnapshot: num(row.turnaround_snapshot),
        creditBudgetSnapshot: num(row.credit_budget_snapshot),
        deliverablesSnapshot: jsonValue(row.deliverables_snapshot) as object,
        briefSubmittedAt: asDate(row.brief_submitted_at),
        deliveredAt: asDate(row.delivered_at),
        approvedAt: asDate(row.approved_at),
        autoApproveOn: asDate(row.auto_approve_on),
        upsellFollowUpOn: asDate(row.upsell_follow_up_on),
        creditAlert: Boolean(row.credit_alert),
        orderStatus: text(row.order_status) || "pending",
        assignedProducerId: row.assigned_producer_id ? String(row.assigned_producer_id) : null,
        assignedAccountManagerId: row.assigned_account_manager_id ? String(row.assigned_account_manager_id) : null,
        startDate: asDate(row.start_date),
        expectedDeliveryDate: asDate(row.expected_delivery_date),
        isDemo: Boolean(row.is_demo),
        createdById: row.created_by_id ? String(row.created_by_id) : null,
      },
    });
  }

  for (const row of data["tasks.Task"] || []) {
    await prisma.task.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        orderId: String(row.order_id),
        clientId: String(row.client_id),
        assignedEmployeeId: row.assigned_employee_id ? String(row.assigned_employee_id) : null,
        serviceId: String(row.service_id),
        title: String(row.title),
        description: text(row.description),
        contentType: text(row.content_type),
        targetAudience: text(row.target_audience),
        contentObjective: text(row.content_objective),
        platform: text(row.platform),
        dimensions: text(row.dimensions),
        referenceLinks: text(row.reference_links),
        brandGuidelines: text(row.brand_guidelines),
        specialInstructions: text(row.special_instructions),
        internalNotes: text(row.internal_notes),
        priority: text(row.priority) || "medium",
        status: text(row.status) || "submitted",
        expectedDeliveryDate: asDate(row.expected_delivery_date),
        createdById: row.created_by_id ? String(row.created_by_id) : null,
      },
    });
  }

  for (const row of data["orders.OrderStatusHistory"] || []) {
    await prisma.orderStatusHistory.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        orderId: String(row.order_id),
        fromStage: text(row.from_stage),
        toStage: String(row.to_stage),
        note: text(row.note),
        actorId: row.actor_id ? String(row.actor_id) : null,
        createdAt: asDate(row.created_at) || new Date(),
      },
    });
  }

  for (const row of data["tasks.TaskStatusHistory"] || []) {
    await prisma.taskStatusHistory.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        taskId: String(row.task_id),
        fromStatus: text(row.from_status),
        toStatus: String(row.to_status),
        note: text(row.note),
        actorId: row.actor_id ? String(row.actor_id) : null,
        createdAt: asDate(row.created_at) || new Date(),
      },
    });
  }

  for (const row of data["tasks.TaskAssignmentHistory"] || []) {
    await prisma.taskAssignmentHistory.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        taskId: String(row.task_id),
        fromEmployeeId: row.from_employee_id ? String(row.from_employee_id) : null,
        toEmployeeId: row.to_employee_id ? String(row.to_employee_id) : null,
        actorId: row.actor_id ? String(row.actor_id) : null,
        createdAt: asDate(row.created_at) || new Date(),
      },
    });
  }

  for (const row of data["orders.Deliverable"] || []) {
    await prisma.deliverable.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        orderId: String(row.order_id),
        title: String(row.title),
        version: num(row.version, 1),
        releaseStatus: text(row.release_status) || "draft",
        storedPath: text(row.stored_file),
        originalFilename: path.basename(text(row.stored_file)),
        clientVisible: Boolean(row.client_visible),
        uploadedById: row.uploaded_by_id ? String(row.uploaded_by_id) : null,
      },
    });
  }

  for (const row of data["orders.RevisionRequest"] || []) {
    const existing = await prisma.revisionRequest.findFirst({
      where: { orderId: String(row.order_id), deliverableId: String(row.deliverable_id), feedback: String(row.feedback) },
    });
    if (!existing) {
      await prisma.revisionRequest.create({
        data: {
          orderId: String(row.order_id),
          deliverableId: String(row.deliverable_id),
          requestedById: row.requested_by_id ? String(row.requested_by_id) : null,
          feedback: String(row.feedback),
          extraPurchaseRequested: Boolean(row.extra_purchase_requested),
          createdAt: asDate(row.created_at) || new Date(),
        },
      });
    }
  }

  for (const row of data["orders.TimeLog"] || []) {
    const existing = await prisma.timeLog.findFirst({
      where: { orderId: String(row.order_id), employeeId: String(row.employee_id), minutes: num(row.minutes), note: text(row.note) },
    });
    if (!existing) {
      await prisma.timeLog.create({
        data: {
          orderId: String(row.order_id),
          employeeId: String(row.employee_id),
          minutes: num(row.minutes),
          note: text(row.note),
          createdAt: asDate(row.created_at) || new Date(),
        },
      });
    }
  }

  for (const row of data["orders.CreditLog"] || []) {
    const existing = await prisma.creditLog.findFirst({
      where: { orderId: String(row.order_id), credits: num(row.credits), note: text(row.note) },
    });
    if (!existing) {
      await prisma.creditLog.create({
        data: {
          orderId: String(row.order_id),
          employeeId: row.employee_id ? String(row.employee_id) : null,
          credits: num(row.credits),
          note: text(row.note),
          createdAt: asDate(row.created_at) || new Date(),
        },
      });
    }
  }

  for (const row of data["core.PaymentRecord"] || []) {
    await prisma.paymentRecord.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        orderId: row.order_id ? String(row.order_id) : null,
        subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
        clientId: String(row.client_id),
        baseAmount: num(row.base_amount),
        gstAmount: num(row.gst_amount),
        amount: num(row.amount),
        amountReceived: num(row.amount_received),
        proofPath: text(row.proof_file),
        isDemo: Boolean(row.is_demo),
        status: text(row.status) || "pending",
        method: text(row.method),
        reference: text(row.reference),
        dueDate: asDate(row.due_date),
        recordedAt: asDate(row.recorded_at),
        notes: text(row.notes),
        createdById: row.created_by_id ? String(row.created_by_id) : null,
      },
    });
  }

  for (const row of data["core.Contract"] || []) {
    await prisma.contract.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        publicId: String(row.public_id),
        organizationId: String(row.organization_id),
        clientId: String(row.client_id),
        orderId: row.order_id ? String(row.order_id) : null,
        title: String(row.title),
        category: text(row.category),
        version: num(row.version, 1),
        documentStatus: text(row.document_status),
        documentPath: text(row.document_file),
        acknowledgedAt: asDate(row.acknowledged_at),
        acknowledgedById: row.acknowledged_by_id ? String(row.acknowledged_by_id) : null,
        value: num(row.value),
        status: text(row.status) || "draft",
        startDate: asDate(row.start_date),
        endDate: asDate(row.end_date),
        notes: text(row.notes),
        createdById: row.created_by_id ? String(row.created_by_id) : null,
      },
    });
  }

  for (const row of data["core.Attachment"] || []) {
    await prisma.attachment.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        organizationId: row.organization_id ? String(row.organization_id) : null,
        orderId: row.order_id ? String(row.order_id) : null,
        taskId: row.task_id ? String(row.task_id) : null,
        contractId: row.contract_id ? String(row.contract_id) : null,
        purpose: text(row.purpose) || "task",
        category: text(row.category) || "document",
        clientVisible: Boolean(row.client_visible),
        ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
        originalFilename: String(row.original_filename),
        storedPath: text(row.stored_file),
        fileSize: num(row.file_size),
        contentType: text(row.content_type),
        uploadedById: row.uploaded_by_id ? String(row.uploaded_by_id) : null,
        deletedAt: asDate(row.deleted_at),
        uploadedAt: asDate(row.uploaded_at) || new Date(),
      },
    });
  }

  for (const row of data["core.InAppNotification"] || []) {
    await prisma.inAppNotification.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        organizationId: String(row.organization_id),
        recipientId: String(row.recipient_id),
        workspace: text(row.workspace) || "admin",
        notificationType: text(row.notification_type) || "system",
        title: String(row.title),
        message: text(row.message),
        actionUrl: text(row.action_url),
        relatedPublicId: text(row.related_public_id),
        dedupeKey: text(row.dedupe_key),
        readAt: asDate(row.read_at),
        emailStatus: text(row.email_status) || "skipped",
        emailError: text(row.email_error),
        emailSentAt: asDate(row.email_sent_at),
        createdAt: asDate(row.created_at) || new Date(),
      },
    });
  }

  for (const row of data["core.ActivityLog"] || []) {
    await prisma.activityLog.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        organizationId: row.organization_id ? String(row.organization_id) : null,
        actorId: row.actor_id ? String(row.actor_id) : null,
        event: String(row.event),
        message: text(row.message),
        metadata: (typeof row.metadata === "object" && row.metadata ? row.metadata : {}) as object,
        createdAt: asDate(row.created_at) || new Date(),
      },
    });
  }

  for (const row of data["accounts.AccountInvitation"] || []) {
    const token = text(row.token);
    await prisma.accountInvitation.upsert({
      where: { id: String(row.id) },
      update: {},
      create: {
        id: String(row.id),
        userId: String(row.user_id),
        tokenHash: token.length === 64 && /^[a-f0-9]+$/i.test(token) ? token : hashToken(token),
        purpose: text(row.purpose) || "client",
        expiresAt: asDate(row.expires_at) || new Date(),
        consumedAt: asDate(row.consumed_at),
        invitedById: row.invited_by_id ? String(row.invited_by_id) : null,
      },
    });
  }

  console.log("Imported Django CRM tables into MySQL. PostgreSQL was not modified.");
  console.log(JSON.stringify(counts));
}

main().finally(() => prisma.$disconnect());
