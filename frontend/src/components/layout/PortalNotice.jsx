import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert";

const IKON = { warning: AlertTriangle, success: CheckCircle2, info: Info };

export function PortalNotice({ tone = "info", children, ...props }) {
  const Icon = IKON[tone] || Info;
  return (
    <Alert className={`portal-notice portal-notice-${tone}`} {...props}>
      <Icon size={17} aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
