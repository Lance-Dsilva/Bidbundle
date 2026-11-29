export type PublicEnrollmentAvailability = "open" | "not_ready" | "closed" | "full" | "unavailable";
export const publicEnrollmentCopy: Record<PublicEnrollmentAvailability, { title: string; message: string }> = {
  open: { title: "Review the details before joining", message: "Confirm your home using your HOA invitation, then review the maximum price and save a test card before joining." },
  not_ready: { title: "Enrollment is not open yet", message: "Your community manager needs to finish the service details before you can join. Check back for updates." },
  closed: { title: "Enrollment is closed", message: "This service is no longer accepting new enrollments. You can still review the shared service summary." },
  full: { title: "This group is full", message: "This service has reached its enrollment limit. Ask your community manager about future availability." },
  unavailable: { title: "Enrollment is currently unavailable", message: "You can review the service summary, but enrollment is not available right now. Check back or contact your community manager." },
};
