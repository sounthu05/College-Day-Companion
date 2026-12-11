import { CalendarCheck } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import SegmentedTabs from "../../components/SegmentedTabs";
import TodaysPlanPage from "./TodaysPlanPage";
import TomorrowPrepPage from "./TomorrowPrepPage";

/**
 * One "Plan" page with two tabs: Today (classes to teach) and Tomorrow
 * (lessons and checklist to prepare). The two views are the same components
 * that used to be separate pages.
 *
 * props: tab ("today" | "tomorrow"), onTabChange(tab)
 */
export default function PlanPage({ tab = "today", onTabChange }) {
  const active = tab === "tomorrow" ? "tomorrow" : "today";

  return (
    <>
      <PageHeader
        eyebrow="TODAY AND TOMORROW"
        title="Plan"
        subtitle="Teach today's classes and get ready for tomorrow."
        icon={CalendarCheck}
      />

      <div style={{ margin: "0 0 14px" }}>
        <SegmentedTabs
          label="Plan view"
          value={active}
          onChange={(value) => onTabChange?.(value)}
          options={[
            { value: "today", label: "Today" },
            { value: "tomorrow", label: "Tomorrow" },
          ]}
        />
      </div>

      {active === "today" ? <TodaysPlanPage embedded /> : <TomorrowPrepPage embedded />}
    </>
  );
}
