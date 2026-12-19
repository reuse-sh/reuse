import { docParams } from "@reuse-sh/catalog";
import {
  type DocParams,
  DocRoute,
  docMetadata,
} from "../../../../components/docs/doc-route";

export const dynamicParams = false;
export const generateStaticParams = () =>
  docParams("gestures").map(({ library }) => ({ library }));
export const generateMetadata = ({ params }: { params: DocParams }) =>
  docMetadata(params, "gestures");
export default function Page({ params }: { params: DocParams }) {
  return <DocRoute params={params} prefix="gestures" />;
}
