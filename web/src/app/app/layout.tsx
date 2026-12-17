import { Workspace } from "@/components/workspace";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <Workspace equity={readState().equity}>{children}</Workspace>;
}
