"use client";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Menu } from "lucide-react";
import { getInitials } from "@/lib/utils";

interface HeaderProps {
  userName: string;
  userEmail: string;
  role: string;
  onMenu: () => void;
}

export function Header({ userName, userEmail, role, onMenu }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        {/* Botón hamburguesa: abre la barra lateral en móvil/tablet */}
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onMenu}
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <span className="font-display font-bold text-lg lg:hidden">Carpideck</span>

        <div className="flex-1" />

        {/* Usuario (el cierre de sesión vive abajo a la izquierda, en la barra lateral) */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:block text-right min-w-0">
            <p className="text-sm font-medium truncate">{userName}</p>
            <p className="text-xs text-muted-foreground capitalize truncate">
              {role.toLowerCase()} · {userEmail}
            </p>
          </div>
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarImage src={`https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=5B4636&color=fff&bold=true`} alt={userName} />
            <AvatarFallback>{getInitials(userName)}</AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
}
