import { literals, withFullIris } from "@/jsonld/accessors";
import React, { useMemo } from "react";
import { Chip } from "@mui/material";
import Divider from "@mui/material/Divider";
import { Asset } from "@think-it-labs/edc-connector-client";
import { readValue } from "@think-it-labs/edc-connector-ui/json-ld";
import { MarkdownCollapsableText } from "@/components/molecules/markdown-collapsable-text";
import FieldGrid from "@/components/molecules/field-grid";
import { T } from "@/i18n";
import { ASSET_KEYWORDS, ASSET_DESCRIPTION } from "@/jsonld/asset";
import { assetDataAddressFieldsTitle, assetDataAddressFieldsToShow, assetFieldsToShow, assetPrivateFieldsToShow } from "@/domain/asset/view";

interface AssetDetailsProps {
  asset: Asset;
  participantId: string;
  connectorEndpoint: string;
}

export default function AssetDetails({
  asset,
  participantId,
  connectorEndpoint,
}: AssetDetailsProps) {
  const properties = withFullIris(asset.properties);
  const keywords = literals(properties[ASSET_KEYWORDS]);
  const description = readValue(properties, ASSET_DESCRIPTION);
  const dataAddressTitle = assetDataAddressFieldsTitle(asset);

  const [shownFields, dataAddress, privateFields] = useMemo(
    () => [
      assetFieldsToShow(asset, participantId, connectorEndpoint),
      assetDataAddressFieldsToShow(asset),
      assetPrivateFieldsToShow(asset),
    ],
    [asset, participantId, connectorEndpoint],
  );

  return (
    <div className="asset-details flex flex-col gap-y-2.5">
      <div>
        {description ? (
          <MarkdownCollapsableText data={description} />
        ) : (
          <T string="assets.new.noDescription" />
        )}
      </div>
      <Divider />
      <div className="flex flex-wrap gap-2">
        {keywords.map((keyword: string, index: number) => (
          <Chip
            className="font-medium text-sm !cursor-default"
            color="info"
            clickable
            label={keyword}
            key={index}
          />
        ))}
      </div>

      <div className="flex flex-col gap-y-9">
        <FieldGrid fields={shownFields} />
        <FieldGrid fields={dataAddress} label={dataAddressTitle} />
        <FieldGrid
          fields={privateFields}
          label="assets.new.privateProperties"
        />
      </div>
    </div>
  );
}
