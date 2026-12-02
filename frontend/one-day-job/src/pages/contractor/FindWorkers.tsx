import UnavailableFeature from "../../components/common/UnavailableFeature";
export default function Page() {
  return (
    <UnavailableFeature
      title="Find Workers"
      message="Worker search is unavailable in the current API. Post a job and review the applications it receives."
    />
  );
}
