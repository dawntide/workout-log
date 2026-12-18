"use client";

import { useRouter } from "next/navigation";
import { V2SectionHeader } from "@/components/v2/primitives";
import { APP_ROUTES } from "@/lib/app-routes";

// 화면 제목 규칙(design-guide "화면 제목 규칙"): 하위 화면도 V2SectionHeader h1,
// 뒤로 가기는 윗줄 왼쪽. 서버 페이지라 onClick을 쓰는 이 부분만 클라이언트로 뺀다.
export function CalendarOptionsHeader({
  eyebrow,
  title,
  description,
  backLabel,
}: {
  eyebrow: string;
  title: string;
  description: string;
  backLabel: string;
}) {
  const router = useRouter();
  return (
    <V2SectionHeader
      level="h1"
      back={{ label: backLabel, onClick: () => router.push(APP_ROUTES.calendarHome) }}
      eyebrow={eyebrow}
      title={title}
      description={description}
    />
  );
}
