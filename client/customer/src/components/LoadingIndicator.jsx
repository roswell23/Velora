import { LoaderCircle } from "lucide-react";

export default function LoadingIndicator({ children }) {
  return (
    <span className="loading-indicator">
      <LoaderCircle size={18} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
