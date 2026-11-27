// Icons for vocabulary codes and filter groups (lucide-react, ISC licence). Icons are decoration only:
// every icon sits next to a visible text label and is hidden from screen readers.
import {
  Accessibility,
  Award,
  Baby,
  BadgeCheck,
  BookOpen,
  Brain,
  Building2,
  CalendarClock,
  ClipboardList,
  Clock,
  Flower2,
  Globe,
  GraduationCap,
  HandCoins,
  HandHeart,
  HeartHandshake,
  HeartPulse,
  Hospital,
  House,
  Languages,
  LifeBuoy,
  MapPin,
  MessageSquareText,
  MessagesSquare,
  MonitorSmartphone,
  Phone,
  Pill,
  Stethoscope,
  UserRound,
  Users,
  UsersRound,
  Video,
  type LucideIcon,
} from "lucide-react";

export type { LucideIcon };

export const GROUP_ICONS: Record<string, LucideIcon> = {
  language: Languages,
  type: Stethoscope,
  location: MapPin,
  mode: MonitorSmartphone,
  format: MessagesSquare,
  cost: HandCoins,
  time: Clock,
  concerns: HeartHandshake,
  populations: Users,
  access: Accessibility,
  services: ClipboardList,
};

export const PROFESSION_ICONS: Record<string, LucideIcon> = {
  psychiatrist: Pill,
  psychologist: Brain,
  licensed_therapist: HeartHandshake,
  counselor: MessageSquareText,
  guidance_counselor: GraduationCap,
  psychometrician: ClipboardList,
  social_worker: HandHeart,
  psychotherapist: HeartHandshake,
  other_clinical: Stethoscope,
  non_clinical: UserRound,
};

export const ORG_ICONS: Record<string, LucideIcon> = {
  hospital: Hospital,
  clinic: Stethoscope,
  facility: Building2,
  government_health_office: Building2,
  nonprofit: HandHeart,
  foundation: HandHeart,
  support_group: UsersRound,
  crisis_hotline: LifeBuoy,
  online_service: MonitorSmartphone,
  advocacy_group: Award,
};

export const FORMAT_ICONS: Record<string, LucideIcon> = {
  video: Video,
  phone: Phone,
  text_chat: MessageSquareText,
  in_person: UsersRound,
};

export const SERVICE_ICONS: Record<string, LucideIcon> = {
  consultation: Stethoscope,
  counseling_therapy: HeartHandshake,
  medication: Pill,
  psychological_assessment: ClipboardList,
  training: GraduationCap,
  information: BookOpen,
  inpatient: Hospital,
  drug_rehabilitation: Flower2,
  advocacy: Award,
  emergency: HeartPulse,
  home_care: House,
  halfway_house: House,
};

export const POPULATION_ICONS: Record<string, LucideIcon> = {
  children: Baby,
  adolescents: GraduationCap,
  older_adults: UserRound,
  families: Users,
  couples: HeartHandshake,
};

export { BadgeCheck, CalendarClock, Globe };

/** An icon with fixed size that screen readers skip. */
export function Icon({ as: As, size = 18, className }: { as: LucideIcon; size?: number; className?: string }) {
  return <As size={size} strokeWidth={1.9} aria-hidden="true" focusable="false" className={`icon ${className ?? ""}`} />;
}
