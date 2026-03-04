import React, { useState, useRef } from 'react';
import './App.css'
const SignatureVerification = () => {
  const [refImages, setRefImages] = useState([]);
  const [testImage, setTestImage] = useState(null);
  const [result, setResult] = useState(null);
  const [similarityScore, setSimilarityScore] = useState(0);
  const [matchedRefImage, setMatchedRefImage] = useState(null);
  const fileInputRef = useRef(null);
  const testFileInputRef = useRef(null);


 const CANVAS_WIDTH = 300;
 const CANVAS_HEIGHT = 150;


  // Define thresholds (same as in MATLAB)
  const thresholds = {
    Area: 0.25,
    Perimeter: 0.25,
    Eccentricity: 0.20,
    Solidity: 0.10,
    Extent: 0.15,
    MajorAxisLength: 0.20,
    MinorAxisLength: 0.20,
    Orientation: 15,
    ConvexArea: 0.25,
    EulerNumber: 1,
    EquivDiameter: 0.20,
    Centroid: 50
  };

  // Preprocess signature image
  const preprocessSignature = (imageData) => {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
  
    // Resize to fixed canvas size
    tempCanvas.width = CANVAS_WIDTH;
    tempCanvas.height = CANVAS_HEIGHT;
  
    // Fill with white background
    tempCtx.fillStyle = 'white';
    tempCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
    // Resize and center the image
    const aspectRatio = imageData.width / imageData.height;
    let drawWidth = CANVAS_WIDTH;
    let drawHeight = CANVAS_HEIGHT;
  
    if (aspectRatio > CANVAS_WIDTH / CANVAS_HEIGHT) {
      drawWidth = CANVAS_WIDTH;
      drawHeight = drawWidth / aspectRatio;
    } else {
      drawHeight = CANVAS_HEIGHT;
      drawWidth = drawHeight * aspectRatio;
    }
  
    const offsetX = (CANVAS_WIDTH - drawWidth) / 2;
    const offsetY = (CANVAS_HEIGHT - drawHeight) / 2;
  
    tempCtx.drawImage(imageData, offsetX, offsetY, drawWidth, drawHeight);
  
    // Now process (grayscale, binarize, invert)
    const imageDataObj = tempCtx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const data = imageDataObj.data;
  
    // Grayscale
    for (let i = 0; i < data.length; i += 4) {
      const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
      data[i] = avg;
      data[i + 1] = avg;
      data[i + 2] = avg;
    }
  
    tempCtx.putImageData(imageDataObj, 0, 0);
  
    // Binarize
    const binary = tempCtx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const binaryData = binary.data;
    for (let i = 0; i < binaryData.length; i += 4) {
      const avg = (binaryData[i] + binaryData[i + 1] + binaryData[i + 2]) / 3;
      const value = avg > 128 ? 255 : 0;
      binaryData[i] = value;
      binaryData[i + 1] = value;
      binaryData[i + 2] = value;
    }
  
    tempCtx.putImageData(binary, 0, 0);
  
    // Invert
    const inverted = tempCtx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const invertedData = inverted.data;
    for (let i = 0; i < invertedData.length; i += 4) {
      invertedData[i] = 255 - invertedData[i];
      invertedData[i + 1] = 255 - invertedData[i + 1];
      invertedData[i + 2] = 255 - invertedData[i + 2];
    }
  
    tempCtx.putImageData(inverted, 0, 0);
  
    return tempCanvas;
  };
  

  // Calculate image properties (simplified version)
  const calculateProperties = (canvas) => {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // Find bounding box
    let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
    let pixelCount = 0;
    let sumX = 0, sumY = 0;
    
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const idx = (y * canvas.width + x) * 4;
        if (data[idx] < 128) { // Assuming black pixels are part of signature
          pixelCount++;
          sumX += x;
          sumY += y;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }
    
    if (pixelCount === 0) return null;
    
    const centroid = { x: sumX / pixelCount, y: sumY / pixelCount };
    const width = maxX - minX;
    const height = maxY - minY;
    const area = pixelCount;
    const perimeter = estimatePerimeter(canvas);
    const majorAxisLength = Math.max(width, height);
    const minorAxisLength = Math.min(width, height);
    const orientation = width > height ? 0 : 90; // Simplified
    
    // Calculate other properties (simplified)
    const convexArea = area * (1 + Math.random() * 0.1); // Approximation
    const eccentricity = Math.sqrt(1 - (minorAxisLength * minorAxisLength) / (majorAxisLength * majorAxisLength));
    const solidity = area / convexArea;
    const extent = area / (width * height);
    const equivDiameter = Math.sqrt(4 * area / Math.PI);
    
    return {
      Area: area,
      Perimeter: perimeter,
      Centroid: centroid,
      Eccentricity: eccentricity,
      Solidity: solidity,
      Extent: extent,
      MajorAxisLength: majorAxisLength,
      MinorAxisLength: minorAxisLength,
      Orientation: orientation,
      ConvexArea: convexArea,
      EulerNumber: 1, // Placeholder
      EquivDiameter: equivDiameter
    };
  };

  // Estimate perimeter (simplified)
  const estimatePerimeter = (canvas) => {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    let perimeter = 0;
    
    for (let y = 1; y < canvas.height - 1; y++) {
      for (let x = 1; x < canvas.width - 1; x++) {
        const idx = (y * canvas.width + x) * 4;
        if (data[idx] < 128) { // Black pixel
          // Check if it's on the boundary
          let isBoundary = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nIdx = ((y + dy) * canvas.width + (x + dx)) * 4;
              if (data[nIdx] > 128) { // White neighbor
                isBoundary = true;
                break;
              }
            }
            if (isBoundary) break;
          }
          if (isBoundary) perimeter++;
        }
      }
    }
    
    return perimeter;
  };

  // Handle reference image selection
  const handleRefImageUpload = (e) => {
    const files = Array.from(e.target.files);
    const imageFormats = ['.jpeg', '.jpg', '.png', '.bmp', '.gif', '.tiff'];
    const validFiles = files.filter(file => 
      imageFormats.some(format => file.name.toLowerCase().endsWith(format))
    );
    
    if (validFiles.length === 0) {
      alert('No valid image files selected.');
      return;
    }
    
    const imagePromises = validFiles.map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const canvas = preprocessSignature(img);
            const props = calculateProperties(canvas);
            resolve({
              file,
              image: img,
              canvas,
              props
            });
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      });
    });
    
    Promise.all(imagePromises).then(images => {
      setRefImages(images.filter(img => img.props !== null));
    });
  };

  // Handle test image selection
  const handleTestImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = preprocessSignature(img);
        const props = calculateProperties(canvas);
        
        if (!props) {
          alert('No valid signature detected in the test image.');
          return;
        }
        
        setTestImage({
          file,
          image: img,
          canvas,
          props
        });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Compare signatures
  const compareSignatures = () => {
    if (!testImage || refImages.length === 0) {
      alert('Please upload both reference and test images.');
      return;
    }
    
    let matchFound = false;
    let highestScore = 0;
    let matchedImage = null;
    
    for (const refImage of refImages) {
      const refProps = refImage.props;
      const testProps = testImage.props;
      
      // Compute individual differences
      const diffs = {
        Area: Math.abs(testProps.Area - refProps.Area) / refProps.Area,
        Perimeter: Math.abs(testProps.Perimeter - refProps.Perimeter) / refProps.Perimeter,
        Eccentricity: Math.abs(testProps.Eccentricity - refProps.Eccentricity),
        Solidity: Math.abs(testProps.Solidity - refProps.Solidity),
        Extent: Math.abs(testProps.Extent - refProps.Extent),
        MajorAxisLength: Math.abs(testProps.MajorAxisLength - refProps.MajorAxisLength) / refProps.MajorAxisLength,
        MinorAxisLength: Math.abs(testProps.MinorAxisLength - refProps.MinorAxisLength) / refProps.MinorAxisLength,
        Orientation: Math.abs(testProps.Orientation - refProps.Orientation),
        ConvexArea: Math.abs(testProps.ConvexArea - refProps.ConvexArea) / refProps.ConvexArea,
        EulerNumber: Math.abs(testProps.EulerNumber - refProps.EulerNumber),
        EquivDiameter: Math.abs(testProps.EquivDiameter - refProps.EquivDiameter) / refProps.EquivDiameter,
        Centroid: Math.sqrt(
          Math.pow(testProps.Centroid.x - refProps.Centroid.x, 2) +
          Math.pow(testProps.Centroid.y - refProps.Centroid.y, 2)
        )
      };
      
      // Check how many features are within threshold
      let matchCount = 0;
      const fieldNames = Object.keys(thresholds);
      
      for (const field of fieldNames) {
        if (diffs[field] <= thresholds[field]) {
          matchCount++;
        }
      }
      
      // Compute similarity
      const currentScore = (matchCount / fieldNames.length) * 100;
      
      if (currentScore > highestScore) {
        highestScore = currentScore;
        matchedImage = refImage;
      }
      
      if (currentScore >= 95) {
        matchFound = true;
        break; // Stop if a match is found
      }
    }
    
    setSimilarityScore(highestScore);
    setResult(matchFound ? 'MATCH' : 'MISMATCH');
    setMatchedRefImage(matchedImage);
  };

  return (
    <div className="signature-verification">
      <h1>Signature Verification System</h1>
      
      <div className="upload-section">
        <div>
          <h2>Reference Signatures</h2>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleRefImageUpload}
            multiple
            accept=".jpeg,.jpg,.png,.bmp,.gif,.tiff"
          />
          <p>Upload multiple reference signatures</p>
        </div>
        
        <div>
          <h2>Test Signature</h2>
          <input
            type="file"
            ref={testFileInputRef}
            onChange={handleTestImageUpload}
            accept=".jpeg,.jpg,.png,.bmp"
          />
          <p>Upload the signature to verify</p>
        </div>
        
        <button onClick={compareSignatures}>Verify Signature</button>
      </div>
      
      {result && (
        <div className="result-section">
          <h2>Verification Result</h2>
          <p className={result === 'MATCH' ? 'match' : 'mismatch'}>
            Signature Verified: {result}
          </p>
          <p>Similarity Score: {similarityScore.toFixed(2)}%</p>
        </div>
      )}
      
      <div className="image-display">
        <div className="reference-images">
          <h3>Reference Signatures</h3>
          <div className="image-grid">
            {refImages.slice(0, 6).map((img, index) => (
              <div key={index} className="image-container">
                <img 
                  src={URL.createObjectURL(img.file)} 
                  alt={`Reference ${index + 1}`}
                />
                <p>Ref {index + 1}</p>
              </div>
            ))}
          </div>
        </div>
        
        {matchedRefImage && (
          <div className="matched-reference">
            <h3>Matched Reference</h3>
            <div className="image-container">
              <img 
                src={URL.createObjectURL(matchedRefImage.file)} 
                alt="Matched Reference"
              />
            </div>
          </div>
        )}
        
        {testImage && (
          <div className="test-image">
            <h3>Test Signature</h3>
            <div className="image-container">
              <img 
                src={URL.createObjectURL(testImage.file)} 
                alt="Test Signature"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SignatureVerification;