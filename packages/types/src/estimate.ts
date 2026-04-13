export type EstimateLineItem = {
  id: string;
  label: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
};

export type EstimateStatus = "draft" | "sent" | "approved" | "rejected" | "expired";

export type Estimate = {
  id: string;
  customerId: string;
  jobId?: string;
  status: EstimateStatus;
  currency: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  notes?: string;
  lineItems: EstimateLineItem[];
  createdAt: string;
  updatedAt: string;
};
