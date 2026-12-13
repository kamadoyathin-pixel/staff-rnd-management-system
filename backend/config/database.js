
const mongoose = require("mongoose");

let researchProofBucket;
let profilePhotoBucket;

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected Successfully!");

        // Initialize GridFS after MongoDB connects
        researchProofBucket = new mongoose.mongo.GridFSBucket(
            mongoose.connection.db,
            {
                bucketName: "researchProof"
            }
        );

        profilePhotoBucket = new mongoose.mongo.GridFSBucket(
            mongoose.connection.db,
            {
                bucketName: "profilePhoto"
            }
        );

        console.log("Research Proof & Profile Photo GridFS Initialized!");
    }
    catch (error) {
        console.log("MongoDB Connection Failed!");
        console.log(error.message);
        process.exit(1);
    }
};

// Access the initialized GridFS bucket
const getResearchProofBucket = () => {
    if (!researchProofBucket) {
        throw new Error("Research Proof GridFS is not initialized");
    }

    return researchProofBucket;
};

const getProfilePhotoBucket = () => {
    if (!profilePhotoBucket) {
        throw new Error("Profile Photo GridFS is not initialized");
    }

    return profilePhotoBucket;
};

module.exports = connectDB;
module.exports.getResearchProofBucket = getResearchProofBucket;
module.exports.getProfilePhotoBucket = getProfilePhotoBucket;
