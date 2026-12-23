import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import ReportsMdx from './mdx/reports.mdx';

const WikiReportsPage = () => {
  return (
    <WikiTopic slug="reports">
      <ReportsMdx />
    </WikiTopic>
  );
};

export default WikiReportsPage;
