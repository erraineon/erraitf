import {
  humanize as inflectionHumanize,
  titleize as inflectionTitleize,
  underscore,
} from "inflection";

export function humanize(value: string) {
  return inflectionHumanize(underscore(value.replaceAll("-", "_")));
}

export function titleize(value: string) {
  return inflectionTitleize(underscore(value.replaceAll("-", "_")));
}
