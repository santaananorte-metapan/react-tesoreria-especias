import { SidebarHeader } from "@/components/ui/sidebar";
import { cn } from "@/utils";
import { Link } from "react-router";

interface AppSidebarHeaderProps {
  showContent: boolean;
}

// Logo de la Alcaldía de Santa Ana Norte; con el menú contraído, solo el emblema
export default function AppSidebarHeader({
  showContent,
}: AppSidebarHeaderProps) {
  return (
    <SidebarHeader className={cn("px-5 pt-5", showContent ? "pb-6" : "pb-8")}>
      <Link to="/" className="flex items-center justify-center">
        {showContent ? (
          <img className="h-24 w-auto" src="/images/logo/logoazul.png" alt="Alcaldía Municipal de Santa Ana Norte" />
        ) : (
          <img src="/favicon-alcaldia.png" alt="Alcaldía Municipal de Santa Ana Norte" className="size-9" />
        )}
      </Link>
    </SidebarHeader>
  );
}
