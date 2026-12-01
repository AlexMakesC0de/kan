import type { NextPageWithLayout } from "~/pages/_app";
import { getDashboardLayout } from "~/components/Dashboard";
import Popup from "~/components/Popup";
import View from "~/views/ext-my-day";

const MyDayPage: NextPageWithLayout = () => {
  return (
    <>
      <View />
      <Popup />
    </>
  );
};

MyDayPage.getLayout = (page) => getDashboardLayout(page);

export default MyDayPage;
