import type { NextPageWithLayout } from "~/pages/_app";
import { getDashboardLayout } from "~/components/Dashboard";
import Popup from "~/components/Popup";
import View from "~/views/ext-reports/dashboard";

const ReportsPage: NextPageWithLayout = () => {
  return (
    <>
      <View />
      <Popup />
    </>
  );
};

ReportsPage.getLayout = (page) => getDashboardLayout(page);

export default ReportsPage;
