import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

/**
 * The way back to the page this one sits under. It names that page rather
 * than saying "Back", and goes to it rather than through history, so it
 * works the same when the page was opened from a link or a notification.
 */
export const BackLink: React.FC<{
  to: string;
  children: React.ReactNode;
  className?: string;
}> = ({ to, children, className }) => (
  <Button
    variant="ghost"
    size="sm"
    className={cn("-ml-2 self-start", className)}
    asChild
  >
    <Link to={to}>
      <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
      {children}
    </Link>
  </Button>
);
