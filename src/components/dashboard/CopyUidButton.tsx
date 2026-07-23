"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

type CopyUidButtonProps = {
  value: string;
};

export function CopyUidButton({ value }: CopyUidButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
      {copied ? "Copied!" : "Copy UID"}
    </Button>
  );
}
