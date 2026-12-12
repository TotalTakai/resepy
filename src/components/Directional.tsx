// Directional icons (back, chevrons, next) mirror in right-to-left layouts. The logo and media controls never do.
import { ChevronLeft, ChevronRight, type LucideProps } from 'lucide-react-native';
import { I18nManager } from 'react-native';

export const BackIcon = (p: LucideProps) => (I18nManager.isRTL ? <ChevronRight {...p} /> : <ChevronLeft {...p} />);
export const ForwardIcon = (p: LucideProps) => (I18nManager.isRTL ? <ChevronLeft {...p} /> : <ChevronRight {...p} />);
