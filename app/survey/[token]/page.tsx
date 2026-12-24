import type { Metadata } from 'next';
import { NamingSurveyForm } from '@/components/surveys/naming-survey-form';

export const metadata: Metadata = {
  title: '네이밍 설문지',
  description: '이름을 짓기 전에 몇 가지를 여쭤볼게요. 눌러서 편하게 답해 주세요.',
  robots: { index: false, follow: false },
};

export default function SurveyPage({ params }: { params: { token: string } }) {
  return <NamingSurveyForm token={params.token} />;
}
