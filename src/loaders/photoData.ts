import ExifReader from "exifreader";

// Extract exif data and width/height so that full dimensions are known and
// thumbnails can be generated without a probe.
export async function getPhotoData(object: R2ObjectBody) {
  const bytes = await object.arrayBuffer();

  const tags = ExifReader.load(bytes, {
    includeTags: { exif: true, file: true },
  });
  const width = tags["Image Width"]?.value;
  const height = tags["Image Height"]?.value;
  if (!width || !height) {
    throw new Error(`Failed to get size for photo ${object.key}`);
  }
  const orientation = tags.Orientation?.value;
  const rotated = typeof orientation === "number" && orientation >= 5;
  const date = tags.DateTimeOriginal?.description;
  const takenAt = date
    ? new Date(
        date.replace(/^(\d{4}):(\d{2}):(\d{2}) /, "$1-$2-$3T") +
          (tags.OffsetTimeOriginal?.description ?? "Z"),
      )
    : undefined;

  return {
    uploaded: object.uploaded,
    width: rotated ? height : width,
    height: rotated ? width : height,
    exif: {
      takenAt:
        takenAt && !Number.isNaN(takenAt.getTime()) ? takenAt : undefined,
      cameraMake: tags.Make?.description,
      cameraModel: tags.Model?.description,
      lens: tags.LensModel?.description,
      focal: tags.FocalLength?.description,
      aperture: tags.FNumber?.description,
      shutter: tags.ExposureTime?.description,
      iso: tags.ISOSpeedRatings?.description
        ? `ISO ${tags.ISOSpeedRatings.description}`
        : undefined,
    },
  };
}
