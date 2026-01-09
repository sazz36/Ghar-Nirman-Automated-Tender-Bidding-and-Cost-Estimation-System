import mongoose from "mongoose";

const bidSchema = new mongoose.Schema(
  {
    tender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tender",
      required: true,
    },
    contractor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contractor",
      required: true,
    },
    contractor_name: { type: String, default: "" },
    tenderTitle: { type: String, required: true },
    bidAmount: { type: Number, required: true },
    projectDuration: { type: Number },
    warranty: { type: Number },
    notes: { type: String },
    documents: [{ type: String }],
    experience: { type: Number, default: 0 },
    successRate: { type: Number, default: 0 },
    clientRating: { type: Number, default: 0 },
    rejectionHistory: { type: Number, default: 0 },
    safetyCertification: { type: String, default: "" },
    licenseCategory: { type: String, default: "" },
    specialization: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Under Review", "Accepted", "Rejected"],
      default: "Under Review",
    },
    submissionDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Bid = mongoose.model("Bid", bidSchema);

export default Bid;
