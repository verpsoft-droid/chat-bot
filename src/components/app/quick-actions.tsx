import { Plus, MessagesSquare, Users, Send, Zap, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "../ui/button";

export function QuickActions() {
  return (
    <DropdownMenu>
      {/* asChild: the Button IS the trigger — without it Radix renders its
       * own <button> around ours, which is invalid HTML (nested buttons)
       * and breaks React hydration. */}
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Buat</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Tindakan cepat
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/inbox" className="gap-2">
            <MessagesSquare className="h-4 w-4" /> Percakapan baru
            <DropdownMenuShortcut>C</DropdownMenuShortcut>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/contacts" className="gap-2">
            <Users className="h-4 w-4" /> Tambah kontak
            <DropdownMenuShortcut>N</DropdownMenuShortcut>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/campaigns" className="gap-2">
            <Send className="h-4 w-4" /> Kampanye baru
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/automations" className="gap-2">
            <Zap className="h-4 w-4" /> Otomatisasi baru
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/ai-studio" className="gap-2">
            <Sparkles className="h-4 w-4 text-accent" /> Tanya AI Studio
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
