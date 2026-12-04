"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
}

const baseClasses = "inline-flex items-center justify-center rounded border border-transparent px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";

const variantClasses = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/90",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  link: "underline-offset-4 hover:underline text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-ratio-100",
};

const sizeClasses = {
  default: "h-10 py-2 px-4",
  sm: "h-9 py-1.5 px-3",
  lg: "h-11 py-3 px-8",
  icon: "h-10 w-10",
};

export function Button(props: ButtonProps) {
  const { className, variant = "default", size = "default", asChild = false, ...attrs } = props;
  const variantClass = variantClasses[variant] || variantClasses.default;
  const sizeClass = sizeClasses[size] || sizeClasses.default;
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      className={cn(
        baseClasses,
        variantClass,
        sizeClass,
        "focus-visible:ring-offset-background",
        className
      )}
      {...attrs}
    />
  );
}
