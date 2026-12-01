import { AssetIcon } from "@/components/atoms/asset-icon";
import {
  ASSET_DESCRIPTION,
  ASSET_KEYWORDS,
  ASSET_TITLE,
  ASSET_VERSION,
} from "@/jsonld/asset";
import { truncate } from "@/utilities/utilities";
import { Card, CardContent, Chip } from "@mui/material";
import Typography from "@mui/material/Typography";
import { Asset } from "@think-it-labs/edc-connector-client";
import { readValue } from "@think-it-labs/edc-connector-ui/json-ld";
import { clickableProps } from "@/utilities/a11y";
import { literals, withFullIris } from "@/jsonld/accessors";

export interface AssetCardProps {
  asset: Asset,
  participantId: string,
  onClick?: () => void
}

export default function AssetCard({ asset, participantId, onClick = () => { } }: AssetCardProps) {
  const properties = withFullIris(asset.properties);
  const keywords = literals(properties[ASSET_KEYWORDS]);
  const slicedKeywords = keywords.slice(0, 3);
  const remainingKeywordsCount = keywords.length - slicedKeywords.length;

  const title = readValue(properties, ASSET_TITLE);
  const description = truncate(readValue(properties, ASSET_DESCRIPTION), 200);
  const version = readValue(properties, ASSET_VERSION);

  return (
    <Card className="asset-card w-full max-w-[300px]" {...clickableProps(onClick)}>
      <CardContent className="flex flex-col gap-y-3">
        <div className="flex flex-row gap-x-4 items-start">
          <AssetIcon asset={asset} fontSize="large" />
          <div className="flex flex-col">
            <Typography variant="h4" className="!leading-none hover:underline cursor-pointer [word-break:break-word]" data-testid="asset-title">
              {title}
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
            <Chip className="font-medium text-sm !cursor-default" color="info" clickable label={keyword} key={index} />
          )}
          {remainingKeywordsCount <= 0 ? "" : <Chip className="font-medium text-sm !cursor-default" clickable label={`+${remainingKeywordsCount}`} key={slicedKeywords.length} />}
        </div>
      </CardContent>
    </Card>
  );
}
