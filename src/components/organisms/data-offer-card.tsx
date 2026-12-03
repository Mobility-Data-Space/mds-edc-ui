import { AssetIcon } from "@/components/atoms/asset-icon";
import {
  ASSET_DESCRIPTION,
  ASSET_KEYWORDS,
  ASSET_TITLE,
  ASSET_VERSION,
} from "@/jsonld/asset";
import { datasetToAsset } from "@/utilities/catalog";
import { truncate } from "@/utilities/utilities";
import { Card, CardContent, Chip } from "@mui/material";
import Typography from "@mui/material/Typography";
import { Dataset } from "@think-it-labs/edc-connector-client";
import { readValue } from "@think-it-labs/edc-connector-ui/json-ld";
import { clickableProps } from "@/utilities/a11y";
import { literals, withFullIris } from "@/jsonld/accessors";

export interface DataOfferCardProps {
  dataset: Dataset,
  participantId: string,
  onClick?: () => void
  dataTestId?: string;
}

export default function DataOfferCard({ dataset, participantId, dataTestId, onClick = () => { } }: DataOfferCardProps) {
  const properties = withFullIris(dataset);
  const assetTitle = readValue(properties, ASSET_TITLE)
  const keywords = literals(properties[ASSET_KEYWORDS]);
  const slicedKeywords = keywords.slice(0, 3);
  const remainingKeywordsCount = keywords.length - slicedKeywords.length;

  const description = truncate(readValue(properties, ASSET_DESCRIPTION), 200);
  const version = readValue(properties, ASSET_VERSION);

  return (
    <Card className="w-full max-w-[300px]" {...clickableProps(onClick)} data-testid={dataTestId}>
      <CardContent className="flex flex-col gap-y-3">
        <div className="flex flex-row gap-x-4 items-start">
          <AssetIcon asset={datasetToAsset(dataset)} fontSize="large" />
          <div className="flex flex-col">
            <Typography variant="h4" className="title !leading-none hover:underline cursor-pointer [word-break:break-word]" data-testid="asset-title">
              {assetTitle}
            </Typography>
            <Typography variant="body1" color="textSecondary">
              {participantId}
            </Typography>
          </div>
        </div>

        <Typography className="line-clamp-5">
          {description}
        </Typography>

        <div className="flex flex-wrap gap-2">
          {version && <Chip className="font-medium text-sm !cursor-default" clickable label={version} key={-1} color="primary" />}
          {slicedKeywords.map((keyword: string, index: number) =>
            <Chip className="font-medium text-sm !cursor-default" clickable label={keyword} key={index} />
          )}
          {remainingKeywordsCount <= 0 ? "" : <Chip className="font-medium text-sm !cursor-default" clickable label={`+${remainingKeywordsCount}`} key={slicedKeywords.length} />}
        </div>
      </CardContent>
    </Card >
  );
}
