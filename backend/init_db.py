from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from models import Base

# Update with your actual Postgres credentials
DATABASE_URL = 'postgresql://user:password@localhost:5432/yourdb'

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

if __name__ == '__main__':
    Base.metadata.create_all(bind=engine)
    print('Tables created.')
