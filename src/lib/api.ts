import type { AdminStats, Complaint, Job, Rating, Worker } from "../types";
import { AREAS } from "../data/mock";
import { apiRequest } from "./http";

const areaFor = (location: string) => AREAS[location] ?? Object.values(AREAS).find((a) => a.name === location) ?? { name: location, lat: 0, lng: 0 };
function fromApi(row: any): Job {
  const status: Record<string, Job["status"]> = { open: "Open", applied: "Applied", Applied: "Applied", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled", Hiring: "Hiring", Full: "Full", "Worker accepted": "Worker accepted", "Request pending": "Request pending", "Application rejected": "Application rejected" };
  return { id: String(row.id), title: row.title, description: row.description, skills: row.skills, area: { name: row.location, lat: row.latitude ?? areaFor(row.location).lat, lng: row.longitude ?? areaFor(row.location).lng }, date: row.date, duration: row.duration, wage: row.wage, workersNeeded: row.workers_needed, employerId: String(row.employer_id), employerName: row.employer_name, employerRating: row.employer_rating ?? 0, employerVerified: row.employer_verified, status: status[row.status] ?? "Open", matchScore: row.match_score, matchFactors: row.match_factors ? { skill: row.match_factors.skill/100, distance: row.match_factors.distance/100, wage: row.match_factors.wage/100, availability: row.match_factors.availability/100, rating: row.match_factors.rating/100, distanceKm: row.match_factors.distance_km } : undefined, matchExplanation: row.match_explanation };
}
export async function getJobs(): Promise<Job[]> { return (await apiRequest<any[]>("/api/jobs")).map(fromApi); }
export async function getWorkers(jobId?: string): Promise<Worker[]> {
  const rows = await apiRequest<any[]>(jobId ? `/api/jobs/${jobId}/matches` : "/api/workers");
  return rows.map((w) => ({ id: String(w.id), name: w.name, avatar: w.name.split(/\s+/).map((n: string) => n[0]).join("").slice(0, 2), skills: w.skills, area: { name: w.location, lat: w.latitude ?? areaFor(w.location).lat, lng: w.longitude ?? areaFor(w.location).lng }, maxTravelKm: w.max_travel_km ?? 20, expectedWage: w.expected_wage, rating: w.rating ?? 0, jobsCompleted: 0, verified: w.verified, availableDates: w.availability?.split(",").filter(Boolean) ?? [], phone: "", matchScore: w.match_score, matchFactors: w.factors ? { skill: w.factors.skill/100, distance: w.factors.distance/100, wage: w.factors.wage/100, availability: w.factors.availability/100, rating: w.factors.rating/100, distanceKm: w.factors.distance_km } : undefined, matchExplanation: w.explanation }));
}
function jobPayload(job: Omit<Job, "id">) { return { title: job.title, description: job.description, skills: job.skills, location: job.area.name, latitude: job.area.lat, longitude: job.area.lng, wage: job.wage, start_date: job.date, duration: job.duration, workers_needed: job.workersNeeded }; }
export async function postJob(job: Omit<Job, "id">): Promise<Job> { return fromApi(await apiRequest<any>("/api/jobs", { method: "POST", body: JSON.stringify(jobPayload(job)) })); }
export async function editJob(id: string, job: Omit<Job, "id">): Promise<Job> { return fromApi(await apiRequest<any>(`/api/jobs/${id}`, { method: "PUT", body: JSON.stringify(jobPayload(job)) })); }
export async function acceptJob(jobId: string): Promise<void> { await apiRequest(`/api/jobs/${jobId}/applications`, { method: "POST", body: "{}" }); }
export async function rejectJob(jobId: string): Promise<void> { await apiRequest(`/api/jobs/${jobId}/applications`, { method: "DELETE" }); }
export type EmployerApplication = { id: number; job_id: number; job_title: string; worker_id: number; worker_name: string; status: string; phone: string | null };
export async function getApplications(): Promise<EmployerApplication[]> { return apiRequest("/api/applications"); }
export async function decideApplication(id: number, status: "accepted" | "rejected"): Promise<void> { await apiRequest(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }); }
export type HiringRequest = { id:number; job_id:number; job_title:string; job_status:string; worker_id:number; worker_name:string; employer_name:string; status:string; phone:string|null };
export async function getHiringRequests(): Promise<HiringRequest[]> { return apiRequest("/api/hiring-requests"); }
export async function sendHiringRequest(jobId:string, workerId:string):Promise<void> { await apiRequest(`/api/jobs/${jobId}/hiring-requests`,{method:"POST",body:JSON.stringify({worker_id:Number(workerId)})}); }
export async function decideHiringRequest(id:number,status:"accepted"|"rejected"):Promise<void> { await apiRequest(`/api/hiring-requests/${id}`,{method:"PATCH",body:JSON.stringify({status})}); }
export async function completeJob(id:string):Promise<void> { await apiRequest(`/api/jobs/${id}/complete`,{method:"POST"}); }
export async function updateJobStatus(id:string,status:"cancelled"|"open"):Promise<void> { await apiRequest(`/api/jobs/${id}/status`,{method:"PATCH",body:JSON.stringify({status})}); }
export async function getUserRatings():Promise<{average:number|null;count:number;ratings:{id:number;job_id:number;stars:number;comment:string}[];given:{job_id:number;to_user_id:number}[]}>{ return apiRequest("/api/ratings"); }
export type AdminUser={id:number;full_name:string;email:string;role:string;is_active:boolean;is_verified:boolean;verification_status:string};
export async function getAdminUsers():Promise<AdminUser[]>{return apiRequest("/api/admin/users");}
export async function setVerified(id:number,status:"verified"|"rejected"):Promise<void>{await apiRequest(`/api/admin/users/${id}/verification`,{method:"PATCH",body:JSON.stringify({status})});}
export async function submitRating(rating: Rating): Promise<void> { await apiRequest("/api/ratings", { method: "POST", body: JSON.stringify({ job_id: Number(rating.jobId), to_user_id: Number(rating.toId), stars: rating.stars }) }); }
export async function reportComplaint(complaint: Complaint): Promise<void> { await apiRequest("/api/complaints", { method: "POST", body: JSON.stringify({ category: "Workplace issue", description: complaint.reason, job_id: Number(complaint.jobId) || null }) }); }
export async function getAdminStats(): Promise<AdminStats> {
  const s = await apiRequest<any>("/api/admin/stats");
  return { workers: s.workers, employers: s.employers, jobsPosted: s.jobs_posted, jobsFilled: s.completed_jobs, avgMatchMinutes: 0, activeJobs: s.active_jobs, pendingComplaints: s.pending_complaints, pendingVerifications: s.pending_verifications };
}
export type AdminComplaint = { id: number; job_id: number | null; category: string; description: string; status: string; user_id: number; created_at: string };
export async function getComplaints(): Promise<AdminComplaint[]> { return apiRequest("/api/complaints"); }
export async function resolveComplaint(id: number): Promise<void> { await apiRequest(`/api/complaints/${id}/resolve`, { method: "PATCH" }); }
