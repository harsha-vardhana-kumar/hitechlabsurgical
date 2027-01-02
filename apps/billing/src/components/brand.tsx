import Image from "next/image";
import { BrandLockup } from "@hitech/ui";
import { appName } from "../domain/display";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Image
      src="/brand/hitech-mark.svg"
      alt=""
      width={size}
      height={size}
      loading="eager"
    />
  );
}
export function Brand() {
  return <BrandLockup name={appName} mark={<BrandMark />} />;
}
