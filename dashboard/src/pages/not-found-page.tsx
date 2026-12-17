import { Compass } from "lucide-react";
import { Link } from "react-router";
import { buttonClasses } from "@/components/ui/styles";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state-views";

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
        action={
          <Link to="/" className={buttonClasses("secondary")}>
            Back to overview
          </Link>
        }
      />
    </Card>
  );
}
