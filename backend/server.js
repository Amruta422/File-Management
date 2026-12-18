const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const cors = require("cors");
const { GridFSBucket, ObjectId } = require("mongodb");
const { Readable } = require("stream");
const path = require("path");

require("dotenv").config({
  path: path.join(__dirname, ".env")
});

const app = express();

app.use(cors());
app.use(express.json());

let bucket;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

// Upload API
app.post("/api/files/upload", upload.single("file"), async (req, res) => {
  try {
    if (!bucket) {
      return res.status(503).json({ message: "Database not ready" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please select a file" });
    }

    const uploadStream = bucket.openUploadStream(
      req.file.originalname,
      {
        metadata: {
          contentType: req.file.mimetype
        }
      }
    );

    uploadStream.on("error", (error) => {
      console.error("GridFS upload error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          message: "File upload failed",
          error: error.message
        });
      }
    });

    uploadStream.on("finish", () => {
      res.status(201).json({
        message: "File uploaded successfully",
        fileId: uploadStream.id,
        fileName: req.file.originalname
      });
    });

    // Send the complete Buffer as one stream chunk
    Readable.from([req.file.buffer]).pipe(uploadStream);

  } catch (error) {
    console.error("Upload error:", error);

    res.status(500).json({
      message: "File upload failed",
      error: error.message
    });
  }
});

// Get all stored files
app.get("/api/files", async (req, res) => {
  try {
    const files = await bucket.find({}).toArray();

    res.json(files.map(file => ({
      _id: file._id,
      filename: file.filename,
      length: file.length,
      uploadDate: file.uploadDate
    })));

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Download API
app.get("/api/files/:id/download", async (req, res) => {
  try {
    const fileId = new ObjectId(req.params.id);

    const files = await bucket.find({ _id: fileId }).toArray();

    if (files.length === 0) {
      return res.status(404).json({ message: "File not found" });
    }

    const file = files[0];

    res.set("Content-Type",
      file.metadata?.contentType || "application/octet-stream"
    );

    res.set(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`
    );

    const downloadStream = bucket.openDownloadStream(fileId);

    downloadStream.on("error", (error) => {
      console.error("Download error:", error);
      if (!res.headersSent) {
        res.status(500).json({ message: "Download failed" });
      } else {
        res.destroy(error);
      }
    });

    downloadStream.pipe(res);

  } catch (error) {
    console.error("Download error:", error);

    if (!res.headersSent) {
      res.status(400).json({ message: "Invalid file ID" });
    }
  }
});

// Start server after MongoDB connects
async function startServer() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully");

    bucket = new GridFSBucket(mongoose.connection.db, {
      bucketName: "uploads"
    });

    app.listen(process.env.PORT || 8000, () => {
      console.log("Server running on http://localhost:8000");
    });

  } catch (error) {
    console.error("MongoDB connection failed:", error);
  }
}

startServer();
