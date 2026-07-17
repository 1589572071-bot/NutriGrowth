import { redirect } from "next/navigation";

export default function ClosedLoopRedirect() {
  redirect("/analytics");
}
