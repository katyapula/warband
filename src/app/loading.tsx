import { PageSkeleton } from "@/shared/ui/PageSkeleton";

// Shown while any page loads; the header (in the layout) stays in place.
export default function Loading() {
  return <PageSkeleton />;
}
