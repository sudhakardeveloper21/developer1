export type ClientTaskStatus =
  | "submitted"
  | "under_review"
  | "brief_complete"
  | "brief_checked"
  | "queued"
  | "in_production"
  | "quality_check"
  | "awaiting_approval"
  | "delivered"
  | "completed"
  | "revision_requested";

export type ClientTaskKind = "one_off" | "monthly_pack";

export type ClientTaskView = {
  id: string;
  taskNumber: string;
  title: string;
  serviceName: string | null;
  packageName: string | null;
  orderId: string | null;
  orderNumber: string | null;
  status: ClientTaskStatus | string;
  kind: ClientTaskKind;
  creativeDirection: string | null;
  revisionLimit: number;
  revisionsUsed: number;
  producerLabel: string | null;
  accountManagerName: string | null;
  submittedAt: string;
  dueDate: string | null;
  description: string | null;
  source: "client_task" | "order";
  progressIndex: number;
  revisionRequested: boolean;
};

export type MonthlyPackView = {
  subscriptionId: string;
  title: string;
  subtitle: string;
  approvalLabel: string;
  approvalDeadline: string | null;
  items: {
    id: string;
    dateLabel: string;
    title: string;
    format: string;
    href: string;
  }[];
  moreCount: number;
  calendarHref: string;
};

export type client_task_status = ClientTaskStatus;