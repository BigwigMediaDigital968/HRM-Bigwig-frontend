import LoginCard from "@/app/components/LoginCard";

export default function EmployeeLogin() {
  return (
    <LoginCard
      role="EMPLOYEE"
      heading="Employee sign in"
      idLabel="Email or Employee ID"
      idPlaceholder="Enter your email or employee ID"
    />
  );
}
