import type { NextPageWithLayout } from "~/pages/_app";
import { getDashboardLayout } from "~/components/Dashboard";
import Popup from "~/components/Popup";
import View from "~/views/ext-reports/work";

const ReportsWorkPage: NextPageWithLayout = () => {
  return (
    <>
      <View />
      <Popup />
    </>
  );
};

ReportsWorkPage.getLayout = (page) => getDashboardLayout(page);

export default ReportsWorkPage;
