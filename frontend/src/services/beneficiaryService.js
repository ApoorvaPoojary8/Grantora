
import api from "./api";

const API_URL = "/beneficiaries";

// Admin: get all beneficiaries with optional search and filters
export const getBeneficiaries = (params) =>
  api.get(API_URL, { params });

// Admin: get beneficiary by ID
export const getBeneficiaryById = (id) =>
  api.get(`${API_URL}/${id}`);

// Admin: update beneficiary active/inactive status
export const updateBeneficiaryStatus = (id, active) =>
  api.patch(`${API_URL}/${id}/status`, { active });

// Admin: get all applications submitted by a beneficiary
export const getBeneficiaryApplications = (id) =>
  api.get(`${API_URL}/${id}/applications`);

// Logged-in beneficiary: get own profile
export const getMyBeneficiaryProfile = () =>
  api.get(`${API_URL}/me`);

// Logged-in beneficiary: create own profile
export const createBeneficiary = (data) =>
  api.post(API_URL, data);

// Logged-in beneficiary: update own profile
export const updateMyBeneficiaryProfile = (data) =>
  api.put(`${API_URL}/me`, data);

// Admin: delete beneficiary
export const deleteBeneficiary = (id) =>
  api.delete(`${API_URL}/${id}`);
