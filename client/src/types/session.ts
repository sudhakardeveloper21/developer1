export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  portal: string;
  company: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  profileImage?: string;
  companyLogo?: string;
  organization?: string;
  accountStatus?: string;
  maskedEmail?: string;
};
