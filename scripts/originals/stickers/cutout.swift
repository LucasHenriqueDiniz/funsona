import AppKit
import CoreImage
import Vision

// The subject of a photo with nothing behind it, by Apple's Vision: swift cutout.swift <photo> <out.png>
let given = CommandLine.arguments
guard given.count == 3, let photo = CIImage(contentsOf: URL(fileURLWithPath: given[1]), options: [.applyOrientationProperty: true]),
      let image = CIContext().createCGImage(photo, from: photo.extent) else { fatalError("cannot read the photo") }
let handler = VNImageRequestHandler(cgImage: image)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let found = request.results?.first else { fatalError("no subject in the photo") }
let mask = try found.generateMaskedImage(ofInstances: found.allInstances, from: handler, croppedToInstancesExtent: true)
try CIContext().writePNGRepresentation(of: CIImage(cvPixelBuffer: mask), to: URL(fileURLWithPath: given[2]), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
