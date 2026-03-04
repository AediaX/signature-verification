import React, { useState, useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Grid,
  Card,
  CardMedia,
  CardContent,
  CardActions,
  Avatar,
  Chip,
  Divider,
  Tooltip,
  IconButton,
  useTheme,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  Upload as UploadIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Fingerprint as FingerprintIcon,
  HelpOutline as HelpOutlineIcon,
  Delete as DeleteIcon,
  Compare as CompareIcon,
  CameraAlt as CameraIcon,
  FlipCameraAndroid as FlipCameraIcon,
  Stop as StopIcon
} from '@mui/icons-material';


export default function SignatureVerifier() {
  const [model, setModel] = useState(null);
  const [referenceImages, setReferenceImages] = useState([]);
  const [verifyImage, setVerifyImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modelLoading, setModelLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isCameraFront, setIsCameraFront] = useState(false);
  const [cameraMode, setCameraMode] = useState(null); // 'reference' or 'verify'
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Load MobileNet model once
  useEffect(() => {
    const loadModel = async () => {
      try {
        setModelLoading(true);
        const loadedModel = await mobilenet.load();
        setModel(loadedModel);
      } catch (error) {
        console.error('Failed to load model:', error);
      } finally {
        setModelLoading(false);
      }
    };
    loadModel();

    return () => {
      // Clean up camera stream when component unmounts
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Start camera
  const startCamera = async (facingMode = 'environment') => {
    try {
      const constraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access the camera. Please check permissions.");
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      }
    };

  // Toggle camera front/back
  const toggleCamera = () => {
    stopCamera();
    const newFacingMode = isCameraFront ? 'environment' : 'user';
    setIsCameraFront(!isCameraFront);
    startCamera(newFacingMode);
  };

  // Capture image from camera
  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      
      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Draw video frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Get image data URL
      const imageDataUrl = canvas.toDataURL('image/png');
      
      // Use the captured image based on mode
      if (cameraMode === 'reference') {
        setReferenceImages([...referenceImages, imageDataUrl]);
      } else if (cameraMode === 'verify') {
        setVerifyImage(imageDataUrl);
        setResult(null);
      }
      
      // Close camera dialog
      handleCameraClose();
    }
  };

  // Handle camera dialog open
  const handleCameraOpen = (mode) => {
    setCameraMode(mode);
    setCameraOpen(true);
    startCamera(isCameraFront ? 'user' : 'environment');
  };

  // Handle camera dialog close
  const handleCameraClose = () => {
    stopCamera();
    setCameraOpen(false);
    setCameraMode(null);
  };

  // Convert image to embedding
  const getImageEmbedding = async (imageSrc) => {
    const img = new Image();
    img.src = imageSrc;
    img.crossOrigin = 'anonymous';
    await new Promise((resolve) => (img.onload = resolve));

    const tensor = tf.browser.fromPixels(img).toFloat();
    const resized = tf.image.resizeBilinear(tensor, [224, 224]);
    const batched = resized.expandDims(0);
    return model.infer(batched, true);
  };

  // Compute average embedding from multiple images
  const averageEmbeddings = async (imageUrls) => {
    const embeddings = await Promise.all(imageUrls.map(getImageEmbedding));
    const stacked = tf.stack(embeddings);
    return tf.mean(stacked, 0); // average across axis 0
  };

  // Cosine similarity
  const cosineSimilarity = (a, b) => {
    const aFlat = tf.div(a.flatten(), a.norm());
    const bFlat = tf.div(b.flatten(), b.norm());
    return aFlat.dot(bFlat).dataSync()[0];
  };

  // Verification logic
  const verify = async () => {
    if (!referenceImages.length || !verifyImage || !model) return;
    setLoading(true);
    setResult(null);

    try {
      const refEmbedding = await averageEmbeddings(referenceImages);
      const verifyEmbedding = await getImageEmbedding(verifyImage);

      const similarity = cosineSimilarity(refEmbedding, verifyEmbedding);
      const match = similarity > 0.85; 

      setResult({ similarity, match });
    } catch (error) {
      console.error('Verification failed:', error);
      setResult({ 
        similarity: 0, 
        match: false, 
        error: 'Verification failed. Please try again.' 
      });
    } finally {
      setLoading(false);
    }
  };

  const removeReferenceImage = (index) => {
    const newImages = [...referenceImages];
    newImages.splice(index, 1);
    setReferenceImages(newImages);
  };

  const clearAll = () => {
    setReferenceImages([]);
    setVerifyImage(null);
    setResult(null);
  };

  return (
    <Box sx={{ 
      p: isMobile ? 2 : 4, 
      maxWidth: 1200, 
      mx: 'auto',
      minHeight: '100vh',
      background: theme.palette.mode === 'dark' 
        ? 'linear-gradient(to bottom, #121212, #1e1e1e)' 
        : 'linear-gradient(to bottom, #f5f5f5, #e8e8e8)'
    }}>
      {/* Camera Dialog */}
      <Dialog 
        open={cameraOpen} 
        onClose={handleCameraClose}
        fullScreen
        sx={{background:'rgba(0, 0, 0, 0)'}}
      >
        <DialogTitle>
          {cameraMode === 'reference' ? 'Capture Reference Signature' : 'Capture Signature to Verify'}
        </DialogTitle>
        <DialogContent sx={{ textAlign: 'center' }}>
          <Box
            sx={{
              position: 'relative',
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              bgcolor: 'black',
              top: 0,
              borderRadius: 1,
             
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                objectFit: 'contain'
              }}
            />
            <canvas
              ref={canvasRef}
              style={{ display: 'none' }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'center', pb: 3 }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={<CameraIcon />}
            onClick={captureImage}
            sx={{ mr: 2 }}
          >
            Capture
          </Button>
          <Button
            variant="outlined"
            startIcon={<FlipCameraIcon />}
            onClick={toggleCamera}
            sx={{ mr: 2 }}
          >
            Flip 
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<StopIcon />}
            onClick={handleCameraClose}
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      <Box sx={{ 
        mb: 4,
        textAlign: 'center',
        animation: 'fadeIn 0.5s ease-in',
        '@keyframes fadeIn': {
          from: { opacity: 0, transform: 'translateY(-20px)' },
          to: { opacity: 1, transform: 'translateY(0)' }
        }
      }}>
        <Avatar sx={{ 
          mx: 'auto', 
          mb: 2, 
          bgcolor: theme.palette.primary.main,
          width: 60,
          height: 60
        }}>
          <FingerprintIcon fontSize="large" />
        </Avatar>
        <Typography 
          variant="h4" 
          component="h1" 
          gutterBottom
          sx={{ 
            fontWeight: 700,
            color: theme.palette.mode === 'dark' ? '#fff' : '#333',
            textShadow: theme.palette.mode === 'dark' 
              ? '0 2px 4px rgba(0,0,0,0.5)' 
              : '0 2px 4px rgba(0,0,0,0.1)'
          }}
        >
          Signature Verifier
        </Typography>
        <Typography 
          variant="subtitle1" 
          color="text.secondary"
          sx={{ maxWidth: 600, mx: 'auto' }}
        >
          Upload reference signatures and compare against a new signature to verify authenticity
        </Typography>
      </Box>

      <Grid container spacing={3} justifyContent="center">
        {/* Reference Images Upload */}
        <Grid item xs={12} md={6}>
          <Card 
            elevation={3}
            sx={{ 
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 2,
              overflow: 'hidden'
            }}
          >
            <CardContent sx={{ flexGrow: 1 }}>
              <Box sx={{ 
                display: 'flex', 
                alignItems: 'center', 
                mb: 2 
              }}>
                <Typography variant="h6" component="h2">
                  Reference Signatures
                </Typography>
                <Tooltip title="Upload multiple signatures of the same person for better accuracy">
                  <IconButton size="small" sx={{ ml: 1 }}>
                    <HelpOutlineIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              
              <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  id="upload-ref"
                  onChange={(e) => {
                    const files = Array.from(e.target.files);
                    const urls = files.map((file) => URL.createObjectURL(file));
                    setReferenceImages([...referenceImages, ...urls]);
                  }}
                />
                <label htmlFor="upload-ref" style={{ flex: 1 }}>
                  <Button
                    variant="outlined"
                    component="span"
                    startIcon={<UploadIcon />}
                    fullWidth
                    disabled={modelLoading}
                  >
                    {referenceImages.length > 0 ? 'Add Files' : 'Upload Files'}
                  </Button>
                </label>
                
                <Button
                  variant="outlined"
                  startIcon={<CameraIcon />}
                  onClick={() => handleCameraOpen('reference')}
                  disabled={modelLoading}
                  sx={{ flex: 1 }}
                >
                  Use Camera
                </Button>
              </Box>
              
              {referenceImages.length > 0 && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {referenceImages.length} signature(s) uploaded
                  </Typography>
                  <Box sx={{ 
                    display: 'flex', 
                    flexWrap: 'wrap', 
                    gap: 2,
                    maxHeight: 200,
                    overflowY: 'auto',
                    p: 1,
                    bgcolor: theme.palette.mode === 'dark' 
                      ? 'rgba(255,255,255,0.05)' 
                      : 'rgba(0,0,0,0.03)',
                    borderRadius: 1
                  }}>
                    {referenceImages.map((img, i) => (
                      <Box key={i} sx={{ position: 'relative' }}>
                        <CardMedia
                          component="img"
                          image={img}
                          alt={`Ref ${i}`}
                          sx={{ 
                            width: 80, 
                            height: 40, 
                            objectFit: 'contain',
                            border: `1px solid ${theme.palette.divider}`,
                            borderRadius: 1
                          }}
                        />
                        <IconButton
                          size="small"
                          sx={{ 
                            position: 'absolute', 
                            top: -8, 
                            right: -8,
                            bgcolor: theme.palette.error.main,
                            color: theme.palette.error.contrastText,
                            '&:hover': {
                              bgcolor: theme.palette.error.dark
                            }
                          }}
                          onClick={() => removeReferenceImage(i)}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                </>
              )}
            </CardContent>
            <CardActions sx={{ justifyContent: 'flex-end' }}>
              <Button 
                size="small" 
                onClick={clearAll}
                disabled={referenceImages.length === 0 && !verifyImage}
              >
                Clear All
              </Button>
            </CardActions>
          </Card>
        </Grid>

        {/* Signature to Verify */}
        <Grid item xs={12} md={6}>
          <Card 
            elevation={3}
            sx={{ 
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 2,
              overflow: 'hidden'
            }}
          >
            <CardContent sx={{ flexGrow: 1 }}>
              <Typography variant="h6" component="h2" gutterBottom>
                Signature to Verify
              </Typography>
              
              <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  id="upload-verify"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      setVerifyImage(URL.createObjectURL(file));
                      setResult(null);
                    }
                  }}
                />
                <label htmlFor="upload-verify" style={{ flex: 1 }}>
                  <Button
                    variant="outlined"
                    component="span"
                    startIcon={<UploadIcon />}
                    fullWidth
                    disabled={modelLoading}
                  >
                    {verifyImage ? 'Replace File' : 'Upload File'}
                  </Button>
                </label>
                
                <Button
                  variant="outlined"
                  startIcon={<CameraIcon />}
                  onClick={() => handleCameraOpen('verify')}
                  disabled={modelLoading}
                  sx={{ flex: 1 }}
                >
                  Use Camera
                </Button>
              </Box>
              
              {verifyImage && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Box sx={{ 
                    display: 'flex', 
                    justifyContent: 'center',
                    p: 2,
                    bgcolor: theme.palette.mode === 'dark' 
                      ? 'rgba(255,255,255,0.05)' 
                      : 'rgba(0,0,0,0.03)',
                    borderRadius: 1
                  }}>
                    <CardMedia
                      component="img"
                      image={verifyImage}
                      alt="Signature to verify"
                      sx={{ 
                        maxHeight: 120, 
                        width: 'auto',
                        objectFit: 'contain',
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: 1
                      }}
                    />
                  </Box>
                </>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Verify Button */}
        <Grid item xs={12} md={8}>
          <Box sx={{ 
            display: 'flex', 
            flexDirection: isMobile ? 'column' : 'row',
            gap: 2,
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Button
              variant="contained"
              color="primary"
              size="large"
              onClick={verify}
              disabled={
                !referenceImages.length || 
                !verifyImage || 
                !model || 
                loading || 
                modelLoading
              }
              startIcon={!loading && <CompareIcon />}
              sx={{ 
                minWidth: 200,
                py: 1.5,
                borderRadius: 50,
                boxShadow: theme.shadows[4],
                '&:hover': {
                  boxShadow: theme.shadows[8]
                }
              }}
            >
              {loading ? (
                <>
                  <CircularProgress size={24} color="inherit" sx={{ mr: 2 }} />
                  Verifying...
                </>
              ) : modelLoading ? (
                'Loading Model...'
              ) : (
                'Verify Signatures'
              )}
            </Button>
            
            {modelLoading && (
              <Chip 
                label="Loading AI Model..." 
                color="info"
                size="small"
                sx={{ ml: isMobile ? 0 : 2, mt: isMobile ? 1 : 0 }}
              />
            )}
          </Box>
        </Grid>

        {/* Result */}
        {result && (
          <Grid item xs={12}>
            <Card 
              elevation={4}
              sx={{ 
                border: `1px solid ${result.match ? theme.palette.success.light : theme.palette.error.light}`,
                bgcolor: result.match 
                  ? theme.palette.mode === 'dark' 
                    ? 'rgba(46, 125, 50, 0.2)' 
                    : 'rgba(46, 125, 50, 0.08)'
                  : theme.palette.mode === 'dark' 
                    ? 'rgba(211, 47, 47, 0.2)' 
                    : 'rgba(211, 47, 47, 0.08)',
                animation: 'scaleIn 0.3s ease-out',
                '@keyframes scaleIn': {
                  from: { opacity: 0, transform: 'scale(0.95)' },
                  to: { opacity: 1, transform: 'scale(1)' }
                }
              }}
            >
              <CardContent sx={{ textAlign: 'center' }}>
                <Box sx={{ 
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 2,
                  mb: 2,
                  borderRadius: '50%',
                  bgcolor: result.match ? 'success.light' : 'error.light',
                  color: result.match ? 'success.contrastText' : 'error.contrastText'
                }}>
                  {result.match ? (
                    <CheckCircleIcon fontSize="large" />
                  ) : (
                    <CancelIcon fontSize="large" />
                  )}
                </Box>
                
                <Typography variant="h5" gutterBottom>
                  {result.match ? 'Signatures Match!' : 'Signatures Do Not Match'}
                </Typography>
                
                <Box sx={{ 
                  width: '100%',
                  maxWidth: 400,
                  height: 8,
                  bgcolor: theme.palette.mode === 'dark' ? 'divider' : 'grey.200',
                  borderRadius: 4,
                  overflow: 'hidden',
                  mx: 'auto',
                  mb: 2
                }}>
                  <Box sx={{ 
                    width: `${Math.max(0, Math.min(100, result.similarity * 100))}%`,
                    height: '100%',
                    bgcolor: result.similarity > 0.85 
                      ? theme.palette.success.main 
                      : result.similarity > 0.7 
                        ? theme.palette.warning.main 
                        : theme.palette.error.main,
                    transition: 'width 0.5s ease-out'
                  }} />
                </Box>
                
                <Typography variant="body1" gutterBottom>
                  Similarity Score: <strong>{(result.similarity * 100).toFixed(1)}%</strong>
                </Typography>
                
                <Typography variant="body2" color="text.secondary">
                  {result.similarity > 0.85 
                    ? 'High confidence match' 
                    : result.similarity > 0.7 
                      ? 'Moderate similarity - review recommended'
                      : 'Low similarity - likely mismatch'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
      
      {/* Footer */}
      <Box sx={{ 
        mt: 6, 
        pt: 3, 
        textAlign: 'center',
        borderTop: `1px solid ${theme.palette.divider}`
      }}>
        <Typography variant="body2" color="text.secondary">
          © Amresh Bhuyan Signature Verifier {new Date().getFullYear()}
        </Typography>
      </Box>
    </Box>
  );
}