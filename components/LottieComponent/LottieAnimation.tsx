"use client";

import Lottie from "lottie-react";
import animationData from "@/lib/lottie/fire.json";

type LottieAnimationProps = {
  animationData?: object;
  className?: string;
  loop?: boolean;
  ariaLabel?: string;
};

export default function LottieAnimation({
  animationData: customAnimationData,
  className,
  loop = true,
  ariaLabel,
}: LottieAnimationProps) {
  return (
    <div
      className={className}
      style={className ? undefined : { width: 250, height: 250 }}
      aria-label={ariaLabel}
    >
      <Lottie
        animationData={customAnimationData ?? animationData}
        loop={loop}
        autoplay={true}
      />
    </div>
  );
}
