import { MovedPage } from "@/components/garage/MovedPage";

// Invite links already sent out look like /fleet/join?f=…
const RENAME = { f: "g" };

export default function Page() {
  return <MovedPage to="/join" rename={RENAME} />;
}
