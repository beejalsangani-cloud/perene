import ExpoModulesCore
import UIKit
import Vision
import CoreImage

// Perene's on-device background removal: Apple's Vision "lift subject"
// (VNGenerateForegroundInstanceMaskRequest, iOS 17+). The photo never leaves
// the phone for this step. Returns a transparent PNG (base64) cropped to the
// garment, or nil when the device can't do it or no subject is found — the
// app then keeps the original photo.
public class SubjectLiftModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SubjectLift")

    Function("isAvailable") { () -> Bool in
      if #available(iOS 17.0, *) { return true }
      return false
    }

    AsyncFunction("liftSubject") { (uri: String, maxDimension: Double, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        if #available(iOS 17.0, *) {
          promise.resolve(SubjectLiftModule.lift(uri: uri, maxDimension: CGFloat(maxDimension)))
        } else {
          promise.resolve(nil)
        }
      }
    }
  }

  @available(iOS 17.0, *)
  private static func lift(uri: String, maxDimension: CGFloat) -> [String: Any]? {
    guard let image = loadUpright(uri: uri, maxDimension: maxDimension),
          let cgImage = image.cgImage else { return nil }

    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    let request = VNGenerateForegroundInstanceMaskRequest()
    do {
      try handler.perform([request])
      guard let result = request.results?.first, !result.allInstances.isEmpty else { return nil }
      let buffer = try result.generateMaskedImage(
        ofInstances: result.allInstances,
        from: handler,
        croppedToInstancesExtent: true
      )
      let ciImage = CIImage(cvPixelBuffer: buffer)
      let context = CIContext()
      guard let outCG = context.createCGImage(ciImage, from: ciImage.extent) else { return nil }
      guard let png = UIImage(cgImage: outCG).pngData() else { return nil }
      return [
        "base64": png.base64EncodedString(),
        "width": outCG.width,
        "height": outCG.height,
      ]
    } catch {
      return nil
    }
  }

  // Loads the photo, applies its EXIF orientation, and downsizes it so the
  // longest side is at most maxDimension.
  private static func loadUpright(uri: String, maxDimension: CGFloat) -> UIImage? {
    let url: URL? = uri.hasPrefix("file://") ? URL(string: uri) : URL(fileURLWithPath: uri)
    guard let fileURL = url,
          let data = try? Data(contentsOf: fileURL),
          let source = UIImage(data: data) else { return nil }

    let size = source.size
    let longest = max(size.width, size.height)
    let scale = longest > maxDimension && maxDimension > 0 ? maxDimension / longest : 1
    let target = CGSize(width: (size.width * scale).rounded(), height: (size.height * scale).rounded())

    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let renderer = UIGraphicsImageRenderer(size: target, format: format)
    return renderer.image { _ in
      source.draw(in: CGRect(origin: .zero, size: target))
    }
  }
}
