"use client";

import { Avatar } from "antd";
import Image from "next/image";
import { useState } from "react";
import { brand } from "./theme";

const SIZE = 32;

/**
 * Google profile photo, or the name's initial. The photo goes through
 * next/image so it's cached on our domain: Google rate-limits direct
 * avatar loads, and antd's own fallback misses errors that fire before
 * hydration, leaving a broken-image icon.
 */
export function UserAvatar({ name, image }: { name: string; image: string | null }) {
  const [broken, setBroken] = useState(false);
  const photo =
    image && !broken ? (
      <Image src={image} alt="" width={SIZE} height={SIZE} onError={() => setBroken(true)} />
    ) : undefined;

  return (
    <Avatar size={SIZE} src={photo} style={{ background: brand.primary, color: brand.onPrimary }}>
      {name[0]}
    </Avatar>
  );
}
