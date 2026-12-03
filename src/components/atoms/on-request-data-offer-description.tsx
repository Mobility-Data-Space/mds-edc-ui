import { first, withFullIris } from "@/jsonld/accessors";
import { T, useTranslator } from "@/i18n";
import { removeJsonLdSchemaFromProperties } from "@/utilities/catalog";
import Typography from "@mui/material/Typography";
import { Asset } from "@think-it-labs/edc-connector-client";
import { readValue } from "@think-it-labs/edc-connector-ui/json-ld";
import React from "react";
import { MarkdownText } from "@/components/atoms/markdown-text";

export function OnRequestDataOfferDescription({
  asset,
}: {
  asset: Asset;
}): React.ReactElement {
  const properties = removeJsonLdSchemaFromProperties(
    withFullIris(asset.properties),
  );
  const additionalProperties = readValue(properties, "additionalProperties");
  const onrequest = readValue(first(additionalProperties), "onrequest") == "true";

  const { translator } = useTranslator();

  if (onrequest) {
    return (
      <div>
        <Typography className="text-lg font-normal uppercase">
          <T string="dataOffer.onRequestDataOfferTitle" />
        </Typography>

        <MarkdownText
          data={translator("dataOffer.onRequestDataOfferDescription1")}
        />
        <MarkdownText
          data={translator("dataOffer.onRequestDataOfferDescription2")}
        />
      </div>
    );
  }

  return <></>;
}
