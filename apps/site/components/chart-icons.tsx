import Activity01Icon from "@hugeicons/core-free-icons/Activity01Icon";
import BookOpen01Icon from "@hugeicons/core-free-icons/BookOpen01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import ChartHistogramIcon from "@hugeicons/core-free-icons/ChartHistogramIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import DollarCircleIcon from "@hugeicons/core-free-icons/DollarCircleIcon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import SourceCodeIcon from "@hugeicons/core-free-icons/SourceCodeIcon";
import Target02Icon from "@hugeicons/core-free-icons/Target02Icon";
import { HugeiconsIcon } from "@hugeicons/react";

const icons = {
  bars: ChartHistogramIcon,
  book: BookOpen01Icon,
  chat: BubbleChatIcon,
  clock: Clock01Icon,
  code: SourceCodeIcon,
  coin: DollarCircleIcon,
  pulse: Activity01Icon,
  target: Target02Icon,
  zap: FlashIcon,
};

/** The icon beside a chart card's title. */
export function ChartIcon({ name }: { name: keyof typeof icons }) {
  return <HugeiconsIcon icon={icons[name]} strokeWidth={1.8} />;
}
