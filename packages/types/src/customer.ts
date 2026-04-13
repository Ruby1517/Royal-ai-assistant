export type CustomerAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type CustomerContact = {
  phone?: string;
  email?: string;
  preferredChannel: "sms" | "email" | "phone";
};

export type Customer = {
  id: string;
  firstName: string;
  lastName: string;
  companyName?: string;
  contact: CustomerContact;
  address?: CustomerAddress;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};
