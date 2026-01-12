import boto3
from botocore.exceptions import ClientError

S3_ACCESS_KEY = "AKIA3ETPXFJGJVSFMZPX"
S3_SECRET_KEY = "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"
S3_BUCKET_NAME = "s3videocrafter"
S3_REGION = "us-east-1"

s3 = boto3.client(
    's3',
    aws_access_key_id=S3_ACCESS_KEY,
    aws_secret_access_key=S3_SECRET_KEY,
    region_name=S3_REGION
)

def set_cors():
    print(f"Setting CORS configuration for bucket: {S3_BUCKET_NAME}...")
    cors_configuration = {
        'CORSRules': [{
            'AllowedHeaders': ['*'],
            'AllowedMethods': ['GET', 'HEAD'], # Browsers need GET/HEAD for video
            'AllowedOrigins': ['*'], # Allow all origins (localhost, production IP, etc.)
            'ExposeHeaders': ['ETag', 'Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type'],
            'MaxAgeSeconds': 3000
        }]
    }
    try:
        s3.put_bucket_cors(Bucket=S3_BUCKET_NAME, CORSConfiguration=cors_configuration)
        print("SUCCESS: CORS configuration updated. Browsers should now be able to play videos directly from S3.")
    except Exception as e:
        print(f"FAILED to set CORS: {e}")

if __name__ == "__main__":
    set_cors()
