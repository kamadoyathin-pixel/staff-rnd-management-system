
const mongoose = require("mongoose");

// 1. Journal-specific information
const journalDetailsSchema = new mongoose.Schema({
    journalName: String,
    volume: String,
    number: String,
    doi: String,
    publicationMonth: { type: Number, min: 1, max: 12, default: 12 },
    publicationYear: { type: Number, default: 2000 },
    pageNumber: String,
    issn: String,
    indexing: [{
        type: String,
        enum: ["Scopus", "WoS", "SCI", "Refereed"]
    }],
    sdgGoals: [String]
}, { _id: false });


// 2. Conference-specific information
const conferenceDetailsSchema = new mongoose.Schema({
    conferenceName: String,
    volume: String,
    number: String,
    doi: String,
    isbn: String,
    publicationMonth: { type: Number, min: 1, max: 12, default: 12 },
    publicationYear: { type: Number, default: 2000 },
    pageNumber: String,
    indexing: [{
        type: String,
        enum: ["Scopus", "WoS", "SCI", "Refereed"]
    }]
}, { _id: false });


// 3. Book publication information
const bookDetailsSchema = new mongoose.Schema({
    isbnIssn: String,
    publisher: String,
    publicationMonth: { type: Number, min: 1, max: 12, default: 12 },
    publicationYear: { type: Number, default: 2000 }
}, { _id: false });


// 4. Book chapter information
const bookChapterDetailsSchema = new mongoose.Schema({
    bookTitle: String,
    isbnIssn: String,
    publisher: String,
    publicationMonth: { type: Number, min: 1, max: 12, default: 12 },
    publicationYear: { type: Number, default: 2000 }
}, { _id: false });


// 5. Patent-specific information
const patentDetailsSchema = new mongoose.Schema({
    inventors: [String],
    applicationNumber: String,
    filingDate: Date,
    publicationDate: Date,
    patentStatus: {
        type: String,
        trim: true
    }
}, { _id: false });


// Category-specific information container
const detailsSchema = new mongoose.Schema({
    journal: {
        type: journalDetailsSchema,
        default: undefined
    },
    conference: {
        type: conferenceDetailsSchema,
        default: undefined
    },
    book: {
        type: bookDetailsSchema,
        default: undefined
    },
    bookChapter: {
        type: bookChapterDetailsSchema,
        default: undefined
    },
    patent: {
        type: patentDetailsSchema,
        default: undefined
    }
}, { _id: false });


// Proof image metadata
const proofSchema = new mongoose.Schema({
    storageKey: {
        type: String,
        required: true
    },
    originalName: {
        type: String,
        required: true
    },
    mimeType: {
        type: String,
        enum: [
            "image/jpeg",
            "image/png",
            "image/webp",
            "application/pdf"
        ],
        required: true
    },
    size: {
        type: Number,
        required: true,
        min: 1,
        max: 5 * 1024 * 1024
    }
}, { _id: false });


// Research status history
const statusHistorySchema = new mongoose.Schema({
    status: {
        type: String,
        enum: ["Submitted", "Accepted", "Published"],
        required: true
    },
    changedAt: {
        type: Date,
        default: Date.now
    },
    changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, { _id: false });


// Main ResearchRecord schema
const researchRecordSchema = new mongoose.Schema({

    // Staff member who owns this record
    staff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Staff",
        required: true
    },

    // Research category
    category: {
        type: String,
        enum: [
            "Journal",
            "Conference",
            "Book Publication",
            "Book Chapter",
            "Patent"
        ],
        required: true
    },

    // Research title (also aliased as Title of paper for Journal)
    titleOfPaper: {
        type: String,
        required: true,
        trim: true
    },

    // Calendar year (e.g. "01 JAN 2026 - 31 DEC 2026")
    calendarYear: {
        type: String,
        required: true,
        match: /^\d{2}\sJAN\s\d{4}\s-\s\d{2}\sDEC\s\d{4}$/
    },

    // Current research status
    status: {
        type: String,
        enum: ["Submitted", "Accepted", "Published"],
        default: "Submitted"
    },

    // Proof image is required when research becomes Published
    proof: {
        type: proofSchema,
        default: undefined
    },

    // Category-specific information
    details: {
        type: detailsSchema,
        required: true
    },

    // Record of status changes
    statusHistory: {
        type: [statusHistorySchema],
        default: []
    }

}, { timestamps: true });


// Ensure the correct category-specific details are present
researchRecordSchema.pre("validate", function () {

    const categoryDetails = {
        "Journal": "journal",
        "Conference": "conference",
        "Book Publication": "book",
        "Book Chapter": "bookChapter",
        "Patent": "patent"
    };

    const expectedKey = categoryDetails[this.category];

    if (!expectedKey || !this.details?.[expectedKey]) {
        this.invalidate(
            "details",
            "Details for the selected research category are required"
        );
        return;
    }

    const suppliedKeys = Object.keys(this.details.toObject());

    if (suppliedKeys.some(key => key !== expectedKey)) {
        this.invalidate(
            "details",
            "Only the selected category's details are allowed"
        );
    }

    // Proof is mandatory when research is Published
    if (this.status === "Published" && !this.proof) {
        this.invalidate(
            "proof",
            "Proof image is required for published research"
        );
    }
});


// Useful for staff research and report queries
researchRecordSchema.index({
    staff: 1,
    category: 1,
    status: 1
});
researchRecordSchema.index({ updatedAt: -1 });

const ResearchRecord = mongoose.model(
    "ResearchRecord",
    researchRecordSchema
);

module.exports = ResearchRecord;
