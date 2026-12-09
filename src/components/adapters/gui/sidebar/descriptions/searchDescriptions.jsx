import { PopupTextField } from "../../reusable_components/sidebarComponents.jsx";

export const nodeSearchDescription = (
  <div>
    <div className="margin-0">
      Available fields: <PopupTextField textInside={"name:"} /> full node ID or name, <PopupTextField textInside={"attr:"} /> attribute,{" "}
      <PopupTextField textInside={"attrs:"} /> number of attributes, and <PopupTextField textInside={"neighbors:"} /> distinct adjacent nodes.
    </div>
    <div className="pad-top-1" />
    <div>
      Text fields use case-insensitive substring matching. Each plain term is matched across node IDs, names, and attributes. Join required terms with{" "}
      <PopupTextField textInside={"and"} /> and exclusions with <PopupTextField textInside={"not"} />. For example, find AKT2 sites while excluding AKT20 with{" "}
      <PopupTextField textInside={"AKT2 and S446 and T451 and not AKT20"} />. Add <PopupTextField textInside={"name:"} /> or{" "}
      <PopupTextField textInside={"attr:"} /> to limit a term to one field. Use alternatives with <PopupTextField textInside={"or"} /> inside parentheses,
      and quotes for values containing spaces. Numeric fields support{" "}
      <PopupTextField textInside={"="} />, <PopupTextField textInside={"!="} />, <PopupTextField textInside={">"} />,{" "}
      <PopupTextField textInside={">="} />, <PopupTextField textInside={"<"} />, and <PopupTextField textInside={"<="} />.
    </div>
    <div className="pad-top-05" />
    <div>Examples:</div>
    <PopupTextField textInside={"AKT"} /> <PopupTextField textInside={"name:AKT1"} />{" "}
    <PopupTextField textInside={'name:AKT1 and not attr:"phosphorylation"'} />{" "}
    <PopupTextField textInside={"attr:signaling and neighbors:>3"} />{" "}
    <PopupTextField textInside={"(attr:kinase or attr:phosphatase) and not attr:predicted"} /> <PopupTextField textInside={"attrs:>=2"} />
  </div>
);

export const linkSearchDescription = (
  <div>
    <div className="margin-0">
      Available fields: <PopupTextField textInside={"name:"} /> link ID or name, <PopupTextField textInside={"attr:"} /> attribute,{" "}
      <PopupTextField textInside={"attrs:"} /> number of attributes, <PopupTextField textInside={"source:"} />, and{" "}
      <PopupTextField textInside={"target:"} />. For bidirectional links, either endpoint matches both
      {" "}<PopupTextField textInside={"source:"} /> and <PopupTextField textInside={"target:"} />.
    </div>
    <div className="pad-top-1" />
    <div>
      Text fields use case-insensitive substring matching. Each plain term is matched across link IDs, names, attributes, sources, and targets. Join
      required terms with <PopupTextField textInside={"and"} />, exclusions with <PopupTextField textInside={"not"} />, and alternatives with{" "}
      <PopupTextField textInside={"or"} /> inside parentheses. Use quotes for values containing spaces. Numeric fields support{" "}
      <PopupTextField textInside={"="} />, <PopupTextField textInside={"!="} />, <PopupTextField textInside={">"} />,{" "}
      <PopupTextField textInside={">="} />, <PopupTextField textInside={"<"} />, and <PopupTextField textInside={"<="} />.
    </div>
    <div className="pad-top-05" />
    <div>Examples:</div>
    <PopupTextField textInside={"AKT"} /> <PopupTextField textInside={"name:T2D"} />{" "}
    <PopupTextField textInside={"source:AKT1 and target:MTOR"} /> <PopupTextField textInside={'attr:"t2d group" and not attr:predicted'} />{" "}
    <PopupTextField textInside={"(attr:activation or attr:inhibition) and attrs:>=2"} />
  </div>
);
